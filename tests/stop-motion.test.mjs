import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STOP_MOTION_DEFAULTS,
  safeMediaName,
  resolveStopMotionConfig,
  isVideoContentType,
  isImageContentType,
  probeMedia,
  detectStopMotion,
  stopMotionSectionHtml,
  stopMotionHeroButtonHtml,
  hasStaticStoryVideo,
  settleWithin
} from '../assets/stop-motion.js';
import {readFileSync} from 'node:fs';

const response = (status, type) => ({ok: status >= 200 && status < 300, status, headers: new Headers(type ? {'content-type': type} : {}), body: null});

// Fake fetch keyed by URL; records each call's method.
function fakeFetch(table, calls = []) {
  return async (url, opts = {}) => {
    const method = opts.method || 'GET';
    calls.push(`${method} ${url}`);
    const entry = table[url];
    const r = typeof entry === 'function' ? entry(method) : entry;
    if (r instanceof Error) throw r;
    return r || response(404, 'text/plain');
  };
}

test('safeMediaName accepts plain basenames with the right extension only', () => {
  assert.equal(safeMediaName('stop-motion.mp4', ['mp4']), 'stop-motion.mp4');
  assert.equal(safeMediaName('Clip_2.v1.MP4', ['mp4']), 'Clip_2.v1.MP4');
  for (const bad of ['../x.mp4', 'a/b.mp4', '.hidden.mp4', 'x.mov', 'mp4', 'x.mp4"onerror=1', 'x .mp4', '', null, 42, {}]) {
    assert.equal(safeMediaName(bad, ['mp4']), '', String(bad));
  }
  assert.equal(safeMediaName(`${'a'.repeat(130)}.mp4`, ['mp4']), '');
  assert.equal(safeMediaName('poster.webp', ['jpg', 'jpeg', 'png', 'webp']), 'poster.webp');
});

test('resolveStopMotionConfig: defaults, overrides, false, invalid values', () => {
  assert.deepEqual(resolveStopMotionConfig(undefined), {...STOP_MOTION_DEFAULTS});
  assert.deepEqual(resolveStopMotionConfig(true), {...STOP_MOTION_DEFAULTS});
  assert.deepEqual(resolveStopMotionConfig([1]), {...STOP_MOTION_DEFAULTS});
  assert.equal(resolveStopMotionConfig(false), null);
  assert.deepEqual(resolveStopMotionConfig({video: 'short.mp4', poster: 'p.png', credit: '  製作：某某  '}),
    {video: 'short.mp4', poster: 'p.png', credit: '製作：某某'});
  assert.deepEqual(resolveStopMotionConfig({video: '../../secret.mp4', poster: 'p.mp4', credit: 7}), {...STOP_MOTION_DEFAULTS});
  assert.equal(resolveStopMotionConfig({credit: '   '}).credit, STOP_MOTION_DEFAULTS.credit);
  assert.equal(resolveStopMotionConfig({credit: 'x'.repeat(500)}).credit.length, 200);
});

test('content-type detection rejects the SPA html fallback', () => {
  assert.equal(isVideoContentType('video/mp4'), true);
  assert.equal(isVideoContentType('Video/MP4; codecs="avc1"'), true);
  assert.equal(isVideoContentType('text/html; charset=utf-8'), false);
  assert.equal(isVideoContentType('application/octet-stream'), false);
  assert.equal(isVideoContentType(null), false);
  assert.equal(isImageContentType('image/jpeg'), true);
  assert.equal(isImageContentType('text/html'), false);
  assert.equal(isImageContentType(''), false);
});

test('probeMedia uses HEAD and trusts Content-Type, not status', async () => {
  const calls = [];
  const f = fakeFetch({'/v.mp4': response(200, 'video/mp4'), '/spa.mp4': response(200, 'text/html; charset=utf-8')}, calls);
  assert.equal(await probeMedia('/v.mp4', isVideoContentType, f), true);
  assert.equal(await probeMedia('/spa.mp4', isVideoContentType, f), false);
  assert.equal(await probeMedia('/missing.mp4', isVideoContentType, f), false);
  assert.deepEqual(calls, ['HEAD /v.mp4', 'HEAD /spa.mp4', 'HEAD /missing.mp4']);
});

test('probeMedia falls back to a ranged GET when HEAD fails or is not allowed', async () => {
  const calls = [];
  const f = fakeFetch({
    '/a.mp4': m => m === 'HEAD' ? new TypeError('network') : response(206, 'video/mp4'),
    '/b.mp4': m => m === 'HEAD' ? response(405, 'text/plain') : response(206, 'video/mp4'),
    '/c.mp4': () => new TypeError('offline')
  }, calls);
  assert.equal(await probeMedia('/a.mp4', isVideoContentType, f), true);
  assert.equal(await probeMedia('/b.mp4', isVideoContentType, f), true);
  assert.equal(await probeMedia('/c.mp4', isVideoContentType, f), false);
  assert.deepEqual(calls, ['HEAD /a.mp4', 'GET /a.mp4', 'HEAD /b.mp4', 'GET /b.mp4', 'HEAD /c.mp4', 'GET /c.mp4']);
});

test('detectStopMotion: video required, poster optional, false disables without fetching', async () => {
  const base = './stories/demo/';
  const both = fakeFetch({[`${base}stop-motion.mp4`]: response(200, 'video/mp4'), [`${base}stop-motion-poster.jpg`]: response(200, 'image/jpeg')});
  assert.deepEqual(await detectStopMotion(base, undefined, both), {
    videoUrl: `${base}stop-motion.mp4`, posterUrl: `${base}stop-motion-poster.jpg`, credit: STOP_MOTION_DEFAULTS.credit, downloadName: 'stop-motion.mp4'
  });
  const spaPoster = fakeFetch({[`${base}stop-motion.mp4`]: response(200, 'video/mp4'), [`${base}stop-motion-poster.jpg`]: response(200, 'text/html')});
  assert.equal((await detectStopMotion(base, undefined, spaPoster)).posterUrl, '');
  assert.equal(await detectStopMotion(base, undefined, fakeFetch({[`${base}stop-motion.mp4`]: response(200, 'text/html')})), null);
  const calls = [];
  assert.equal(await detectStopMotion(base, false, fakeFetch({}, calls)), null);
  assert.deepEqual(calls, []);
  const custom = await detectStopMotion(base, {video: 'film.mp4', credit: '<b>x</b>'}, fakeFetch({[`${base}film.mp4`]: response(200, 'video/mp4')}));
  assert.equal(custom.videoUrl, `${base}film.mp4`);
  assert.equal(custom.credit, '<b>x</b>');
});

test('section markup escapes dynamic values and is labelled 定格動畫', () => {
  const html = stopMotionSectionHtml({videoUrl: './stories/demo/stop-motion.mp4', posterUrl: '', credit: '<img src=x onerror=alert(1)>', downloadName: 'stop-motion.mp4'});
  assert.match(html, /定格動畫/);
  assert.match(html, /<video id="stop-motion-video" controls playsinline preload="metadata">/);
  assert.match(html, /<source src="\.\/stories\/demo\/stop-motion\.mp4" type="video\/mp4">/);
  assert.match(html, /下載影片/);
  assert.doesNotMatch(html, /poster=/);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(stopMotionSectionHtml({videoUrl: 'v.mp4', posterUrl: 'p.jpg', credit: 'c', downloadName: 'v.mp4'}), /poster="p\.jpg"/);
  assert.equal(stopMotionSectionHtml(null), '');
  assert.match(stopMotionHeroButtonHtml(), /data-jump-stopmo/);
});

test('hasStaticStoryVideo: stop-motion replaces the static video; otherwise unchanged', () => {
  const ready = {media: {video: 'narrated-preview.mp4', poster: 'p.png'}, videoStatus: 'ready'};
  const film = {videoUrl: './stories/demo/stop-motion.mp4', posterUrl: '', credit: 'c', downloadName: 'stop-motion.mp4'};
  assert.equal(hasStaticStoryVideo(ready), true);
  assert.equal(hasStaticStoryVideo(ready, {stopMotion: null}), true);
  assert.equal(hasStaticStoryVideo(ready, {stopMotion: film}), false);
  assert.equal(hasStaticStoryVideo(ready, {en: true}), false);
  assert.equal(hasStaticStoryVideo({...ready, videoStatus: 'pending'}), false);
  assert.equal(hasStaticStoryVideo({media: {poster: 'p.png'}, videoStatus: 'pending'}, {stopMotion: film}), false);
  assert.equal(hasStaticStoryVideo(null), false);
});

test('settleWithin returns the result, or the fallback on timeout / rejection', async () => {
  const PENDING = Symbol('pending');
  assert.equal(await settleWithin(Promise.resolve('film'), 50, PENDING), 'film');
  assert.equal(await settleWithin(Promise.resolve(null), 50, PENDING), null);
  assert.equal(await settleWithin(new Promise(() => {}), 10, PENDING), PENDING);
  assert.equal(await settleWithin(Promise.reject(new Error('x')), 50, PENDING), PENDING);
});

test('story page: one video only — the theatre video follows the replacement rule, probe settles before first render', () => {
  const src = readFileSync(new URL('../assets/book-experience.js', import.meta.url), 'utf8');
  // Every place that decides on #chapter-video goes through the single rule.
  assert.doesNotMatch(src, /hasVideo = [^;]*data\.media\?\.video/);
  assert.equal((src.match(/const hasVideo = showsStaticVideo\(\);/g) || []).length, 2);
  assert.match(src, /hasStaticStoryVideo\(data, \{en: [^}]*stopMotion\}\)/);
  // The bounded wait happens before the first render(); a late result never adds a second video.
  const boot = src.slice(src.lastIndexOf('loadInitialRoute();'));
  assert.ok(boot.indexOf('await settleWithin(stopMotionProbe') < boot.indexOf('render();'));
  assert.match(boot, /!hasStaticStoryVideo\(data\)\) stopMotionProbe\.then\(showStopMotion\)/);
});

// Renders book-experience.js in a vm sandbox (same approach as faith-reading.test.mjs) and returns the page HTML.
import vm from 'node:vm';
import {faithLines, FaithVoice} from '../assets/faith-reading.js';
import {viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel} from '../assets/viewing-display.js';
import {createStopMotionPlayer, scrollToStopMotion} from '../assets/stop-motion.js';
function renderStory(mode, {staticVideo = true, film = null} = {}) {
  const nodes = new Map();
  function node(selector) {
    if (!nodes.has(selector)) nodes.set(selector, {innerHTML: '', textContent: '', handlers: {}, dataset: {}, style: {}, classList: {remove() {}, add() {}, toggle() {}},
      addEventListener(type, cb) { this.handlers[type] = cb; }, insertAdjacentHTML() {}, focus() {}, scrollIntoView() {}, pause() {}, querySelector: node, querySelectorAll() { return []; }});
    return nodes.get(selector);
  }
  const data = JSON.parse(readFileSync(new URL('../stories/george-and-father/story.json', import.meta.url)));
  if (!staticVideo) { data.videoStatus = 'pending'; delete data.media.video; }
  const source = readFileSync(new URL('../assets/book-experience.js', import.meta.url), 'utf8')
    .replace(/^(?:import[^\n]*\n|await ready;\n)+/, '').split('try {\n  const [sRes, mRes, cRes]')[0];
  const store = new Map();
  const ctx = vm.createContext({FaithVoice, faithLines, viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel,
    hasStaticStoryVideo, stopMotionSectionHtml, stopMotionHeroButtonHtml, createStopMotionPlayer, scrollToStopMotion,
    storyData: data, film, URLSearchParams, location: {search: '?s=george-and-father', hash: ''},
    document: {querySelector: node, getElementById: node, documentElement: {style: {setProperty() {}}, dataset: {}}, addEventListener() {}},
    window: {speechSynthesis: {getVoices: () => [], speak() {}, cancel() {}}, addEventListener() {}},
    SpeechSynthesisUtterance: class {}, Audio: class { play() { return Promise.resolve(); } pause() {} },
    HTMLMediaElement: class {}, localStorage: {getItem: k => store.get(k) || null, setItem: (k, v) => store.set(k, v)}, navigator: {}, console,
    setTimeout, clearTimeout, setInterval, clearInterval});
  vm.runInContext(source, ctx);
  vm.runInContext(`data = storyData; stopMotion = film; activeMode = '${mode}'; render();`, ctx);
  return node('#exp-root').innerHTML;
}
const countVideos = html => (html.match(/<video\b/g) || []).length;
const FILM = {videoUrl: './stories/george-and-father/stop-motion.mp4', posterUrl: './stories/george-and-father/stop-motion-poster.jpg',
  credit: STOP_MOTION_DEFAULTS.credit, downloadName: 'stop-motion.mp4'};

test('with a stop-motion film: no #chapter-video, exactly one video, theatre falls back to the narrated stage', () => {
  for (const mode of ['toddler', 'theatre', 'comic', 'reader']) {
    const html = renderStory(mode, {film: FILM});
    assert.doesNotMatch(html, /id="chapter-video"/, mode);
    assert.equal(countVideos(html), 1, mode);
    assert.match(html, /id="stop-motion-video" controls playsinline/, mode);
    assert.match(html, /lemo-animi by Lemomo（CC BY-NC）/, mode);
    assert.match(html, /data-jump-stopmo/, mode);
  }
  const theatre = renderStory('theatre', {film: FILM});
  assert.match(theatre, /id="stage-play-btn"/);
  assert.match(theatre, /完整影片請看下方「🎬 定格動畫」/);
  assert.doesNotMatch(theatre, /精準跳轉播放影片/);
  assert.doesNotMatch(theatre, /narrated-preview\.mp4/);
});

test('without a stop-motion film: the static theatre video stays exactly as before', () => {
  const theatre = renderStory('theatre');
  assert.match(theatre, /<video id="chapter-video" controls playsinline preload="metadata"/);
  assert.match(theatre, /narrated-preview\.mp4/);
  assert.match(theatre, /精準跳轉播放影片/);
  assert.equal(countVideos(theatre), 1);
  assert.doesNotMatch(theatre, /stop-motion|data-jump-stopmo|定格動畫/);
  assert.equal(countVideos(renderStory('toddler')), 0);
});

test('pending static video plus stop-motion film (generous-11 style): only the film', () => {
  const html = renderStory('theatre', {staticVideo: false, film: FILM});
  assert.equal(countVideos(html), 1);
  assert.doesNotMatch(html, /id="chapter-video"/);
  assert.match(html, /id="stop-motion-video"/);
});
