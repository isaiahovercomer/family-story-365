import test from 'node:test';
import assert from 'node:assert/strict';
import {faithLines, FaithVoice} from '../assets/faith-reading.js';
import {viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel} from '../assets/viewing-display.js';
import {hasStaticStoryVideo} from '../assets/stop-motion.js';
const story = {verse:'你們是世上的光。', verseRef:'馬太福音五章十四節', prayer:'主耶穌，使我活在光中。'};
test('scripture and prayer remain verbatim and in the right order', () => {
 assert.deepEqual(faithLines(story), ['一起讀經。',story.verse,story.verseRef,'一起禱告。',story.prayer]);
 assert.deepEqual(faithLines(story,'prayer'),['一起禱告。',story.prayer]);
 assert.deepEqual(faithLines({},'all'),[]);
});
function setup(voices = [{lang:'zh-CN',localService:true},{lang:'zh-TW',localService:true}]) {
 const spoken=[],status=[];
 const engine={getVoices:()=>voices,speak:u=>spoken.push(u),cancel(){},resume(){}};
 const player=new FaithVoice(engine,text=>({text}),s=>status.push(s));
 return {player,spoken,status};
}
test('uses local Taiwan voice and advances only when each line finishes',()=>{
 const {player,spoken,status}=setup();player.play(['經文','禱告'],.8);
 assert.equal(spoken.length,1);assert.equal(spoken[0].voice.lang,'zh-TW');assert.equal(spoken[0].rate,.8);
 spoken[0].onend(); assert.equal(spoken[1].text,'禱告'); spoken[1].onend();assert.equal(player.active,false);assert.match(status.at(-1),/朗讀完成/);
});
test('stopping or replacing narration prevents stale callbacks from continuing',()=>{
 const {player,spoken}=setup();player.play(['一','二']); const old=spoken[0];player.stop();old.onend();assert.equal(spoken.length,1);
 player.play(['三']);old.onerror();assert.equal(player.active,true);assert.equal(spoken.at(-1).text,'三');
});
test('missing local voice is explicit; does not silently use network voice',()=>{
 const {player,spoken,status}=setup([{lang:'zh-TW',localService:false}]);assert.equal(player.play(['經文']),false);assert.equal(spoken.length,0);assert.match(status.at(-1),/尚無可用/);
});
test('speech error stops queue and provides recovery',()=>{
 const {player,spoken,status}=setup();player.play(['一','二']);spoken[0].onerror();spoken[0].onend();assert.equal(spoken.length,1);assert.equal(player.active,false);assert.match(status.at(-1),/未完成/);
});

import vm from 'node:vm';
import {readFileSync} from 'node:fs';
function reader(mode, withVideo = false) {
 const nodes = new Map(), spoken = [], audios = [];
 function node(selector) {
  if (!nodes.has(selector)) nodes.set(selector, {innerHTML:'',textContent:'',handlers:{},dataset:{},style:{},classList:{remove(){},add(){},toggle(){}},
   addEventListener(type, cb){this.handlers[type]=cb;},focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;},pause(){this.paused=true;},querySelector:node,querySelectorAll(){return [];}});
  return nodes.get(selector);
 }
 const data = JSON.parse(readFileSync(new URL('../stories/clear-07/story.json',import.meta.url)));
 if (withVideo) {data.videoStatus='ready';data.media.video='story.mp4';}
 const source = readFileSync(new URL('../assets/book-experience.js',import.meta.url),'utf8').replace(/^(?:import[^\n]*\n|await ready;\n)+/,'').split('try {\n  const [sRes, mRes, cRes]')[0];
 const store = new Map();
 const ctx = vm.createContext({FaithVoice,faithLines,hasStaticStoryVideo,viewingToolbarHtml,installViewingDisplay,afterViewingRender,SPEED_RATES,speedLabel,storyData:data,URLSearchParams,location:{search:'?s=clear-07',hash:''},
  document:{querySelector:node,getElementById:node,documentElement:{style:{setProperty(){}},dataset:{}},addEventListener(){}},
  window:{speechSynthesis:{getVoices:()=>[{lang:'zh-TW',localService:true}],speak:u=>spoken.push(u),cancel(){}},addEventListener(){}},
  SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
  Audio:class{constructor(src){this.src=src;audios.push(this);}play(){return Promise.resolve();}pause(){this.paused=true;}},
  localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},navigator:{},console,
  setTimeout,clearTimeout,setInterval,clearInterval});
 vm.runInContext(source,ctx);
 vm.runInContext(`data=storyData; activeMode='${mode}'; render();`,ctx);
 return {ctx,nodes,spoken,audios,html:()=>node('#exp-root').innerHTML,run:s=>vm.runInContext(s,ctx)};
}
test('all four modes render the same visible faith destination; reader defaults to illustration and challenge',()=>{
 for (const mode of ['toddler','theatre','comic','reader']) {
  const app=reader(mode);assert.match(app.html(),/id="faith-ending"/);assert.match(app.html(),/data-faith="all"/);
  assert.match(app.html(),/故事 → 讀經 → 禱告/);
  if(mode==='reader'){assert.match(app.html(),/data-challenge="0-clue"/);assert.doesNotMatch(app.html(),/mode-reader text-first/);}
 }
});
test('last flipbook narration reaches faith ending and obeys auto-faith opt-out',()=>{
 for (const auto of [true,false]) {
  const app=reader('toddler');app.run(`pageIdx=data.versions.toddler.pages.length-1;autoFaith=${auto};render();`);
  app.nodes.get('#btn-read').handlers.click();app.audios.at(-1).onended();
  assert.equal(app.nodes.get('#faith-ending').focused,true);assert.equal(app.spoken.length,auto?1:0);
 }
});
test('last animated scene and actual video ended both enter the faith ending',()=>{
 const app=reader('theatre');app.run('activeClip=getTheatreSegments().length-1;render();');
 app.nodes.get('#stage-play-btn').handlers.click();app.audios.at(-1).onended();assert.equal(app.spoken[0].text,'一起讀經。');
 const video=reader('theatre',true);video.nodes.get('#chapter-video').handlers.ended();assert.equal(video.spoken[0].text,'一起讀經。');
});
test('starting story narration cancels faith speech and ignores its old callback',()=>{
 const app=reader('reader');app.run('playFaith()');const old=app.spoken[0];app.run("playAudio('r01.mp3')");old.onend();assert.equal(app.spoken.length,1);
});

test('四種觀看模式與圖卡、讀經頁都有全螢幕與一鍵投影按鈕',()=>{
 for (const mode of ['toddler','theatre','comic','reader']) {
  const app=reader(mode);
  const html=app.html();
  assert.match(html,/data-viewing-fullscreen/);
  assert.match(html,/data-viewing-cast/);
  assert.match(html,/>全螢幕</);
  assert.match(html,/>一鍵投影</);
  assert.equal((html.match(/data-viewing-host/g)||[]).length >= 2, true);
 }
});
