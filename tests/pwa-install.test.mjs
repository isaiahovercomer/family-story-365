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
 assert.match(sw,/^const CACHE_NAME = 'family-story-365-shell-v[1-9]\d*';$/m);
 const shellAssets=sw.match(/^const SHELL_ASSETS = \[([\s\S]*?)^\];/m);
 assert.ok(shellAssets,'Service worker declares the offline shell assets');
 const cached=new Set([...shellAssets[1].matchAll(/^\s*'([^']+)'[,]?$/gm)].map(item=>item[1]));
 for(const page of ['index.html','story.html','book.html']){
  const html=readFileSync(new URL(page,root),'utf8');
  const styles=[...html.matchAll(/<link\s+rel="stylesheet"\s+href="(\.\/assets\/(?:site|book-experience)\.css(?:\?[^"]*)?)"/g)].map(link=>link[1]);
  assert.equal(styles.length,page==='index.html'?1:2,page+' must link to its expected shell styles');
  for(const href of styles)assert.ok(cached.has(href),page+' stylesheet is not pre-cached: '+href);
 }
 assert.match(sw,/\.\/assets\/stop-motion\.js/);
 assert.match(sw,/\.\/assets\/i18n\.js/);
 assert.match(sw,/\.\/assets\/i18n-en\.json/);
});
