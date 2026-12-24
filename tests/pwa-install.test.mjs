import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync,existsSync} from 'node:fs';
const source=readFileSync(new URL('../assets/pwa-features.js',import.meta.url),'utf8').replace(/^(?:import[^\n]*\n|await ready;\n)+/,'');
function setup(navigator={userAgent:'',platform:'',maxTouchPoints:0},standalone=false){
 const handlers={},nodes={};
 const dialog={querySelector(s){return nodes[s]??={textContent:'',hidden:false,disabled:false,addEventListener(e,f){this[e]=f;}};},setAttribute(){},addEventListener(){},showModal(){},close(){}};
 const context=vm.createContext({navigator,location:{pathname:'/story'},window:{addEventListener(k,f){handlers[k]=f;},matchMedia(){return {matches:standalone};}},document:{readyState:'loading',addEventListener(){},querySelectorAll(){return []},getElementById(){return null},createElement(){return dialog},body:{append(){}}},setInterval(){},setTimeout(){},clearTimeout(){},localStorage:{getItem(){return 'done'}},console});
 vm.runInContext(source,context);return {context,handlers,nodes,run:s=>vm.runInContext(s,context)};
}
test('install guidance distinguishes iPad desktop UA and standalone',()=>{
 assert.match(setup({userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5}).run('installInstructions()'),/Safari/);
 assert.match(setup({},true).run('installInstructions()'),/已從主畫面/);
 assert.match(setup({userAgent:'Android'}).run('installInstructions()'),/Chrome/);
});
test('native install event is consumed once and cancellation remains recoverable',async()=>{
 const s=setup();let prompts=0;
 s.handlers.beforeinstallprompt({preventDefault(){},async prompt(){prompts++},userChoice:Promise.resolve({outcome:'dismissed'})});
 s.run('showInstallDialog()');await s.nodes['#install-confirm'].click();
 assert.equal(prompts,1);assert.equal(s.run('deferredInstallPrompt'),null);assert.match(s.nodes['#install-status'].textContent,/取消/);assert.equal(s.nodes['#install-confirm'].disabled,false);
});
test('failed native prompt falls back to instructions',async()=>{
 const s=setup({userAgent:'Android'});s.handlers.beforeinstallprompt({preventDefault(){},async prompt(){throw Error('unavailable')}});s.run('showInstallDialog()');await s.nodes['#install-confirm'].click();assert.match(s.nodes['#install-status'].textContent,/Android/);assert.equal(s.nodes['#install-confirm'].hidden,true);
});
test('manifest icons exist with separate maskable purpose and HTML preview links',()=>{
 const root=new URL('../',import.meta.url);const m=JSON.parse(readFileSync(new URL('manifest.webmanifest',root)));
 assert.equal(m.display,'standalone');assert.ok(m.icons.some(i=>i.purpose==='maskable'));assert.ok(m.icons.some(i=>i.sizes==='192x192'&&i.purpose==='any'));
 for(const i of m.icons)assert.ok(existsSync(new URL(i.src,root)));
 for(const p of ['index.html','story.html','book.html']){const html=readFileSync(new URL(p,root),'utf8');assert.match(html,/share-familytime-v2.jpg/);assert.match(html,/id="install-open"/);assert.equal((html.match(/id="install-open"/g)||[]).length,1);}
 const sw=readFileSync(new URL('sw.js',root),'utf8');
 assert.match(sw,/family-story-365-shell-v\d+/);
 assert.match(sw,/\.\/assets\/stop-motion\.js/);
 assert.match(sw,/\.\/assets\/i18n\.js/);
 assert.match(sw,/\.\/assets\/i18n-en\.json/);
});
function reminderSetup(permission, show){
 const store=new Map([['family-story-365-reminder-v1',JSON.stringify({enabled:true,time:'20:30',lastDate:''})],['family-story-365-tour-v2-reader','done']]);let tick;
 class FixedDate extends Date{constructor(...a){super(...(a.length?a:[2026,11,24,20,30]));}}
 const reg={async showNotification(){if(!show)throw Error('blocked');}};
 const context=vm.createContext({Date:FixedDate,navigator:{userAgent:'',platform:'',maxTouchPoints:0,serviceWorker:{async getRegistration(){return reg;}}},location:{pathname:'/story'},window:{Notification:{permission},addEventListener(){},matchMedia(){return {matches:false};}},Notification:{permission},document:{readyState:'loading',addEventListener(){},querySelectorAll(){return []},getElementById(){return null},createElement(){return {}},body:{append(){}}},setInterval(f){tick=f;},setTimeout(){},clearTimeout(){},localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},console});
 vm.runInContext(source,context);return {tick:()=>tick(),last:()=>JSON.parse(store.get('family-story-365-reminder-v1')).lastDate};
}
test('daily reminder only records lastDate after the notification is actually sent',async()=>{
 const denied=reminderSetup('denied',true);await denied.tick();assert.equal(denied.last(),'');
 const failed=reminderSetup('granted',false);await failed.tick();assert.equal(failed.last(),'');
 const ok=reminderSetup('granted',true);await ok.tick();assert.equal(ok.last(),'2026-12-24');
});
test('reminder copy no longer promises offline-guaranteed alarms and has English text',()=>{
 assert.doesNotMatch(source,/離線必響|100% 準時/);
 const en=JSON.parse(readFileSync(new URL('../assets/i18n-en.json',import.meta.url),'utf8')).exact;
 for(const zh of ['📅 加入手機行事曆','網頁提醒需要頁面持續運作，背景暫停或錯過時間可能無法發送。關閉網頁後需要提醒，請加入手機行事曆並開啟通知。','網頁運作時會嘗試在設定時間提醒您陪孩子共讀故事。','⚠️ 測試通知未能發送，請檢查通知權限與系統設定。'])assert.ok(en[zh],zh);
 assert.doesNotMatch(JSON.stringify(en),/Works Offline|guaranteed daily alarm/);
});
