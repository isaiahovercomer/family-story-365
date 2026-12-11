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
  stopMotionHeroButtonHtml
} from '../assets/stop-motion.js';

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
