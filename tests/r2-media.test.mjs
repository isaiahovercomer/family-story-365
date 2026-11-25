import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest, byteRange } from '../functions/stories/[[path]].js';
const bytes = new TextEncoder().encode('0123456789');
const meta = { size: 10, etag: 'abc', httpEtag: '"abc"', uploaded: new Date('2026-01-01T00:00:00Z'), writeHttpMetadata: h => h.set('Content-Type','audio/mpeg') };
function ctx(headers={}, method='GET', binding={}) {
  return {request: new Request('https://familytime365.pages.dev/stories/demo/p01.mp3',{method,headers}),
    env:{STORY_MEDIA:{head:async()=>meta,get:async(_key,options)=>({...meta, body: options.range ? bytes.slice(options.range.offset, options.range.offset+options.range.length) : bytes}),...binding}},
    next: async()=>new Response('original', {headers:{'X-Media-Source':'static'}})};
}
test('full response preserves content and metadata',async()=>{const r=await onRequest(ctx());assert.equal(await r.text(),'0123456789');assert.equal(r.headers.get('X-Media-Source'),'r2');assert.equal(r.headers.get('Content-Type'),'audio/mpeg');});
test('range supports seeking and suffix',async()=>{for(const [range,text,contentRange] of [['bytes=2-4','234','bytes 2-4/10'],['bytes=-3','789','bytes 7-9/10'],['bytes=8-','89','bytes 8-9/10']]){const r=await onRequest(ctx({Range:range}));assert.equal(r.status,206);assert.equal(await r.text(),text);assert.equal(r.headers.get('Content-Range'),contentRange);}});
test('invalid offsets return 416',async()=>{const r=await onRequest(ctx({Range:'bytes=10-'}));assert.equal(r.status,416);assert.equal(r.headers.get('Content-Range'),'bytes */10');});
test('HEAD never downloads body',async()=>{const r=await onRequest(ctx({},'HEAD',{get:async()=>{throw Error('must not fetch');}}));assert.equal(r.headers.get('X-Media-Source'),'r2');assert.equal(await r.text(),'');});
test('conditional request returns 304',async()=>{const r=await onRequest(ctx({'If-None-Match':'W/"abc"'}));assert.equal(r.status,304);});
test('mismatching If-Range returns full response',async()=>{const r=await onRequest(ctx({Range:'bytes=2-4','If-Range':'"old"'}));assert.equal(r.status,200);assert.equal(await r.text(),'0123456789');});
test('storage missing or unavailable falls back',async()=>{for(const binding of [{head:async()=>null},{head:async()=>{throw Error('storage down');}},{get:async()=>meta}]){const r=await onRequest(ctx({},'GET',binding));assert.equal(await r.text(),'original');}});
test('JSON stays static and absent binding stays available',async()=>{const c=ctx();c.request=new Request('https://familytime365.pages.dev/stories/demo/story.json');assert.equal(await (await onRequest(c)).text(),'original');const d=ctx();d.env={};assert.equal(await (await onRequest(d)).text(),'original');});
test('unsupported and unsafe ranges do not overflow',()=>{assert.equal(byteRange('bytes=0-2,5-8',10),null);assert.equal(byteRange('bytes=999999999999999999-',10),false);});
