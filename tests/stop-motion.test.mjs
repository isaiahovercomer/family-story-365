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
import {stopMotionSubtitleLang, stopMotionSubtitleUrl, parseVttTime, parseVtt, findSubtitleCue, loadStopMotionSubtitles} from '../assets/stop-motion.js';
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
  assert.match(boot, /early === PROBE_PENDING && !showsStaticVideo\(\)\) stopMotionProbe\.then\(showStopMotion\)/);
});

// Renders book-experience.js in a vm sandbox (same approach as faith-reading.test.mjs) and returns the page HTML.
import vm from 'node:vm';
import {faithLines, FaithVoice} from '../assets/faith-reading.js';
import {viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel} from '../assets/viewing-display.js';
import {createStopMotionPlayer, scrollToStopMotion} from '../assets/stop-motion.js';
function renderStory(mode, {staticVideo = true, film = null, slug = 'george-and-father', en = false} = {}) {
  const nodes = new Map();
  function node(selector) {
    if (!nodes.has(selector)) nodes.set(selector, {innerHTML: '', textContent: '', handlers: {}, dataset: {}, style: {}, classList: {remove() {}, add() {}, toggle() {}},
      addEventListener(type, cb) { this.handlers[type] = cb; }, insertAdjacentHTML() {}, focus() {}, scrollIntoView() {}, pause() {}, querySelector: node, querySelectorAll() { return []; }});
    return nodes.get(selector);
  }
  const data = JSON.parse(readFileSync(new URL(`../stories/${slug}/story.json`, import.meta.url)));
  if (!staticVideo) { data.videoStatus = 'pending'; if (data.media) delete data.media.video; }
  const source = readFileSync(new URL('../assets/book-experience.js', import.meta.url), 'utf8')
    .replace(/^(?:import[^\n]*\n|await ready;\n)+/, '').split('try {\n  const [sRes, mRes, cRes]')[0];
  const store = new Map();
  const ctx = vm.createContext({FaithVoice, faithLines, viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel,
    hasStaticStoryVideo, stopMotionSectionHtml, stopMotionHeroButtonHtml, createStopMotionPlayer, scrollToStopMotion,
    storyData: data, film, URLSearchParams, location: {search: `?s=${slug}`, hash: ''}, isEn: () => en, t: s => s, enSourceId: s => s, enCategory: s => s,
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
const filmFor = slug => ({videoUrl: `./stories/${slug}/stop-motion.mp4`, posterUrl: `./stories/${slug}/stop-motion-poster.jpg`,
  credit: STOP_MOTION_DEFAULTS.credit, downloadName: 'stop-motion.mp4'});
const FILM = filmFor('george-and-father');
const STATIC_STAGE = /class="audio-stage|class="video-stage|id="chapter-video"|id="stage-play-btn"|class="filmstrip|data-clip=|id="seg-pause-on"|class="theatre-caption-bar|class="pause-prompt/;

test('stories with a stop-motion film (george-and-father ready video, generous-11 pending video): one film, never a static stage', () => {
  const georgeData = JSON.parse(readFileSync(new URL('../stories/george-and-father/story.json', import.meta.url)));
  const generousData = JSON.parse(readFileSync(new URL('../stories/generous-11/story.json', import.meta.url)));
  assert.equal(hasStaticStoryVideo(georgeData), true, 'george-and-father has a ready static video to replace');
  assert.equal(hasStaticStoryVideo(generousData), false, 'generous-11 only had the narrated stage');
  assert.notEqual(georgeData.stopMotion, false);
  assert.notEqual(generousData.stopMotion, false);
  for (const slug of ['george-and-father', 'generous-11']) {
    for (const en of [false, true]) {
      for (const mode of ['toddler', 'theatre', 'comic', 'reader']) {
        const label = `${slug} ${mode}${en ? ' en' : ''}`;
        const html = renderStory(mode, {slug, en, film: filmFor(slug)});
        assert.equal(countVideos(html), 1, label);
        assert.equal((html.match(/id="stop-motion"/g) || []).length, 1, label);
        assert.match(html, new RegExp(`<video id="stop-motion-video" controls playsinline preload="metadata" poster="\\./stories/${slug}/stop-motion-poster\\.jpg">`), label);
        assert.match(html, /lemo-animi by Lemomo（CC BY-NC）/, label);
        assert.match(html, /download="stop-motion\.mp4"/, label);
        assert.match(html, /data-jump-stopmo/, label);
        assert.doesNotMatch(html, /id="chapter-video"|narrated-preview\.mp4/, label);
        assert.match(html, /id="faith-ending"/, label);
        if (mode === 'theatre') {
          // The film is the theatre's stage: no static stage, scene controls or a second section below.
          assert.doesNotMatch(html, STATIC_STAGE, label);
          assert.match(html, /<section class="theatre-box stopmo-theatre"[\s\S]*?<section id="stop-motion" class="stopmo-section stopmo-stage"/, label);
          assert.ok(html.indexOf('id="stop-motion"') < html.indexOf('id="faith-ending"'), label);
          assert.match(html, /本篇劇場改用定格動畫播放完整故事/, label);
          assert.match(html, /定格動畫・完整故事短片/, label);
          assert.doesNotMatch(html, /逐幕停頓/, label);
          assert.doesNotMatch(html, /完整影片請看下方/, label);
        } else {
          assert.match(html, /<section id="stop-motion" class="stopmo-section" /, label);
          assert.doesNotMatch(html, /stopmo-theatre/, label);
        }
      }
    }
  }
});

test('stories without a stop-motion film (george-and-father without film, ice-cream-money): theatre exactly as before', () => {
  const george = renderStory('theatre');
  assert.match(george, /<div class="video-stage">\s*<video id="chapter-video" controls playsinline preload="metadata"/);
  assert.match(george, /narrated-preview\.mp4/);
  assert.match(george, /精準跳轉播放影片/);
  assert.match(george, /class="filmstrip/);
  assert.match(george, /id="seg-pause-on"/);
  assert.match(george, /6 幕膠捲・逐幕停頓提問/);
  assert.match(george, /先用「逐幕停頓共讀」/);
  assert.equal(countVideos(george), 1);
  assert.doesNotMatch(george, /stop-motion|stopmo|data-jump-stopmo|定格動畫/);
  assert.equal(countVideos(renderStory('toddler')), 0);

  for (const en of [false, true]) {
    for (const mode of ['toddler', 'theatre', 'comic', 'reader']) {
      const html = renderStory(mode, {slug: 'ice-cream-money', en});
      assert.doesNotMatch(html, /stop-motion|stopmo|data-jump-stopmo/, `ice-cream-money ${mode}`);
      if (mode === 'theatre') {
        const iceData = JSON.parse(readFileSync(new URL('../stories/ice-cream-money/story.json', import.meta.url)));
        if (hasStaticStoryVideo(iceData, {en})) assert.match(html, /id="chapter-video"/);
        else {
          assert.match(html, /class="audio-stage/);
          assert.match(html, /id="stage-play-btn"/);
          assert.equal(countVideos(html), 0);
        }
        assert.match(html, /class="filmstrip/);
      }
    }
  }
});

test('theatre film: ended continues to verse and prayer; late detection never yields two videos', () => {
  const src = readFileSync(new URL('../assets/book-experience.js', import.meta.url), 'utf8');
  assert.match(src, /activeMode === 'theatre' && stopMotion\) \{\s*root\.querySelector\('#stop-motion-video'\)\?\.addEventListener\('ended', finishStory\)/);
  assert.match(src, /stopMotion && activeMode !== 'theatre' && typeof stopMotionSectionHtml/);
  const show = src.slice(src.indexOf('function showStopMotion'));
  assert.ok(show.indexOf("if (root.querySelector('#stop-motion')) return;") < show.indexOf('render(); return;'));
});


test('soft subtitles: language mapping, VTT URL derivation, parsing, and cue lookup', () => {
  assert.equal(stopMotionSubtitleLang('zh'), 'zh-TW');
  assert.equal(stopMotionSubtitleLang('zh-TW'), 'zh-TW');
  assert.equal(stopMotionSubtitleLang('zh-Hans'), 'zh-Hans');
  assert.equal(stopMotionSubtitleLang('en'), 'en');
  assert.equal(stopMotionSubtitleUrl('./stories/demo/stop-motion.mp4', 'zh'), './stories/demo/stop-motion.zh-TW.vtt');
  assert.equal(stopMotionSubtitleUrl('./stories/demo/stop-motion.mp4', 'zh-Hans'), './stories/demo/stop-motion.zh-Hans.vtt');
  assert.equal(stopMotionSubtitleUrl('./stories/demo/stop-motion.mp4', 'en'), './stories/demo/stop-motion.en.vtt');

  assert.equal(parseVttTime('00:01:02.500'), 62.5);
  assert.equal(parseVttTime('00:05.250'), 5.25);
  assert.ok(Number.isNaN(parseVttTime('bad')));

  const cues = parseVtt(`WEBVTT

NOTE ignore me

1
00:00:01.000 --> 00:00:03.500 align:center
第一句字幕

00:00:04.000 --> 00:00:06.000
<i>第二句</i>
換行
`);
  assert.equal(cues.length, 2);
  assert.equal(findSubtitleCue(cues, 0.5), '');
  assert.equal(findSubtitleCue(cues, 1.0), '第一句字幕');
  assert.equal(findSubtitleCue(cues, 3.5), '');
  assert.equal(findSubtitleCue(cues, 4.5), '第二句\n換行');
  assert.deepEqual(parseVtt('<html>not vtt</html>'), []);
});

test('loadStopMotionSubtitles: rejects SPA text/html and falls back from en to zh-TW', async () => {
  const vttBody = 'WEBVTT\n\n00:00:00.500 --> 00:00:02.000\n測試字幕\n';
  const f = async url => {
    if (url.endsWith('.en.vtt')) return {ok: true, status: 200, headers: new Headers({'content-type': 'text/html; charset=utf-8'}), text: async () => '<html>SPA</html>'};
    if (url.endsWith('.zh-TW.vtt')) return {ok: true, status: 200, headers: new Headers({'content-type': 'text/vtt; charset=utf-8'}), text: async () => vttBody};
    return {ok: false, status: 404, headers: new Headers(), text: async () => ''};
  };
  const res = await loadStopMotionSubtitles('./stories/demo/stop-motion.mp4', 'en', f);
  assert.equal(res.lang, 'zh-TW');
  assert.equal(res.url, './stories/demo/stop-motion.zh-TW.vtt');
  assert.equal(res.cues.length, 1);
  assert.equal(res.cues[0].text, '測試字幕');
});

test('stopMotionSectionHtml emits <track>, custom subtitle bar, and toggle for each language', () => {
  const htmlZh = stopMotionSectionHtml(FILM, {lang: 'zh'});
  assert.match(htmlZh, /<track kind="subtitles" src="\.\/stories\/george-and-father\/stop-motion\.zh-TW\.vtt" srclang="zh-TW" label="繁體中文">/);
  assert.match(htmlZh, /class="stopmo-sub-bar" data-stopmo-sub/);
  assert.match(htmlZh, /data-stopmo-sub-toggle/);
  assert.match(htmlZh, /支援依頁面語言顯示外掛字幕/);

  const htmlHans = stopMotionSectionHtml(FILM, {lang: 'zh-Hans'});
  assert.match(htmlHans, /stop-motion\.zh-Hans\.vtt" srclang="zh-Hans" label="简体中文"/);

  const htmlEn = stopMotionSectionHtml(FILM, {lang: 'en'});
  assert.match(htmlEn, /stop-motion\.en\.vtt" srclang="en" label="English"/);
});

test('createStopMotionPlayer drives custom subtitle bar on timeupdate, toggles, and handles iOS fullscreen <track>', async () => {
  const vttBody = 'WEBVTT\n\n00:00:01.000 --> 00:00:04.000\n哈囉字幕\n';
  const listeners = new Map();
  const vListeners = new Map();
  const track = {mode: 'showing'};
  const trackEl = {
    attrs: {src: './stories/demo/stop-motion.zh-TW.vtt'},
    getAttribute(k) { return this.attrs[k] || ''; },
    setAttribute(k, v) { this.attrs[k] = v; }
  };
  const sourceEl = {getAttribute: k => k === 'src' ? './stories/demo/stop-motion.mp4' : ''};
  const subBar = {textContent: '', hidden: true};
  const toggleBtn = {textContent: '💬 字幕：開', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, closest: s => s === '[data-stopmo-sub-toggle]' ? toggleBtn : null};
  const videoEl = {
    currentTime: 2.0,
    paused: true,
    ended: false,
    readyState: 1,
    isConnected: true,
    textTracks: [track],
    matches: s => s === '#stop-motion-video',
    getAttribute: () => '',
    querySelector: s => s === 'source' ? sourceEl : (s === 'track' ? trackEl : null),
    addEventListener(type, cb) { vListeners.set(type, cb); }
  };
  const root = {
    addEventListener(type, cb) { listeners.set(type, cb); },
    querySelector: s => s === '#stop-motion-video' ? videoEl : (s === '[data-stopmo-sub]' ? subBar : (s === '[data-stopmo-sub-toggle]' ? toggleBtn : null)),
    querySelectorAll: () => []
  };
  const fetchImpl = async () => ({ok: true, status: 200, headers: new Headers({'content-type': 'text/vtt'}), text: async () => vttBody});
  const player = createStopMotionPlayer(root, {getLang: () => 'zh', fetchImpl});
  player.ensureSubtitles(videoEl);
  await new Promise(r => setTimeout(r, 10));

  assert.equal(track.mode, 'hidden');
  assert.equal(subBar.textContent, '哈囉字幕');
  assert.equal(subBar.hidden, false);

  videoEl.currentTime = 5.0;
  listeners.get('timeupdate')({target: videoEl});
  assert.equal(subBar.textContent, '');
  assert.equal(subBar.hidden, true);

  videoEl.currentTime = 2.0;
  listeners.get('timeupdate')({target: videoEl});
  assert.equal(subBar.textContent, '哈囉字幕');
  vListeners.get('webkitbeginfullscreen')();
  assert.equal(track.mode, 'showing');
  vListeners.get('webkitendfullscreen')();
  assert.equal(track.mode, 'hidden');

  listeners.get('click')({target: toggleBtn});
  assert.equal(subBar.hidden, true);
  assert.equal(toggleBtn.textContent, '💬 字幕：關');
  assert.equal(toggleBtn.attrs['aria-pressed'], 'false');
});
