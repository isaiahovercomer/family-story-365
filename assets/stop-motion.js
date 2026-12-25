// 定格動畫（stop-motion）section shown on a story page when the story folder has stop-motion.mp4.
// Cloudflare Pages answers missing files with the SPA fallback (HTTP 200, text/html), so presence
// is decided by the response Content-Type, never by res.ok alone.

import {getLang} from './i18n.js';

export const STOP_MOTION_DEFAULTS = Object.freeze({
  video: 'stop-motion.mp4',
  poster: 'stop-motion-poster.jpg',
  credit: '動畫製作：lemo-animi by Lemomo（CC BY-NC）'
});
const VIDEO_EXTS = ['mp4'];
const POSTER_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const VIDEO_SELECTOR = '#stop-motion-video';
const SUB_LABELS = Object.freeze({
  'zh-TW': '繁體中文',
  'zh-Hans': '简体中文',
  en: 'English'
});

const escHtml = v => String(v).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);

// Basename only: letters, digits, dot, underscore, hyphen; no leading dot; allowed extension.
export function safeMediaName(name, exts) {
  if (typeof name !== 'string' || !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(name) || name.length > 120) return '';
  const ext = name.slice(name.lastIndexOf('.') + 1).toLowerCase();
  return name.includes('.') && exts.includes(ext) ? name : '';
}

// story.json "stopMotion": false disables the section; an object overrides any field; anything else uses defaults.
// Invalid fields silently fall back to the defaults.
export function resolveStopMotionConfig(raw) {
  if (raw === false) return null;
  const cfg = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const credit = typeof cfg.credit === 'string' ? cfg.credit.trim().slice(0, 200) : '';
  return {
    video: safeMediaName(cfg.video, VIDEO_EXTS) || STOP_MOTION_DEFAULTS.video,
    poster: safeMediaName(cfg.poster, POSTER_EXTS) || STOP_MOTION_DEFAULTS.poster,
    credit: credit || STOP_MOTION_DEFAULTS.credit
  };
}

const mediaType = ct => String(ct || '').split(';')[0].trim().toLowerCase();
export const isVideoContentType = ct => mediaType(ct).startsWith('video/');
export const isImageContentType = ct => mediaType(ct).startsWith('image/');

// HEAD first; fall back to a one-byte ranged GET when HEAD is rejected or fails. Network errors mean "absent".
export async function probeMedia(url, accept, fetchImpl = globalThis.fetch) {
  const matches = res => Boolean(res && res.ok && accept(res.headers?.get?.('content-type')));
  try {
    const res = await fetchImpl(url, {method: 'HEAD', cache: 'no-cache'});
    if (res.ok || res.status === 404) return matches(res);
  } catch { /* fall through to GET */ }
  try {
    const res = await fetchImpl(url, {headers: {Range: 'bytes=0-0'}, cache: 'no-cache'});
    const ok = matches(res);
    try { await res.body?.cancel?.(); } catch { /* ignore */ }
    return ok;
  } catch { return false; }
}

// Resolves to null when the story has no stop-motion video.
export async function detectStopMotion(basePath, rawConfig, fetchImpl = globalThis.fetch) {
  const cfg = resolveStopMotionConfig(rawConfig);
  if (!cfg) return null;
  const videoUrl = basePath + cfg.video;
  if (!await probeMedia(videoUrl, isVideoContentType, fetchImpl)) return null;
  const posterUrl = basePath + cfg.poster;
  const hasPoster = await probeMedia(posterUrl, isImageContentType, fetchImpl);
  return {videoUrl, posterUrl: hasPoster ? posterUrl : '', credit: cfg.credit, downloadName: cfg.video};
}

// The stop-motion film replaces the story's earlier static video, so a page never shows both.
// Mirrors renderTheatre(): the static video is Chinese-only and skipped while still pending.
export function hasStaticStoryVideo(data, {en = false, stopMotion = null} = {}) {
  if (stopMotion || en) return false;
  return Boolean(data?.media?.video && data.videoStatus !== 'pending');
}

// Resolves to the probe's result, or `fallback` once `ms` passes, so the first render never waits long.
export function settleWithin(promise, ms, fallback = null) {
  let timer;
  const timeout = new Promise(resolve => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([Promise.resolve(promise).catch(() => fallback), timeout]).finally(() => clearTimeout(timer));
}

// Maps page language ('zh' | 'zh-Hans' | 'en') to the VTT filename code ('zh-TW' | 'zh-Hans' | 'en').
export function stopMotionSubtitleLang(lang = getLang()) {
  const v = typeof lang === 'string' ? lang.toLowerCase() : '';
  if (v === 'en' || v.startsWith('en-')) return 'en';
  if (v === 'zh-hans' || v === 'zh-cn' || v === 'zh-sg' || v === 'hans') return 'zh-Hans';
  return 'zh-TW';
}

export function stopMotionSubtitleLabel(vttLang) {
  return SUB_LABELS[vttLang] || SUB_LABELS['zh-TW'];
}

export function stopMotionSubtitleUrl(videoUrl, lang = getLang()) {
  if (typeof videoUrl !== 'string' || !videoUrl) return '';
  const code = stopMotionSubtitleLang(lang);
  const slash = videoUrl.lastIndexOf('/');
  const dir = slash >= 0 ? videoUrl.slice(0, slash + 1) : '';
  return `${dir}stop-motion.${code}.vtt`;
}

export function parseVttTime(raw) {
  const m = String(raw || '').trim().match(/^(?:(\d+):)?(\d{2}):(\d{2})[.,](\d{3})$/);
  if (!m) return NaN;
  const h = m[1] ? Number(m[1]) : 0;
  return h * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000;
}

export function parseVtt(raw) {
  if (typeof raw !== 'string') return [];
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
  if (!/^WEBVTT\b/.test(text)) return [];
  const blocks = text.split(/\n\s*\n/);
  const cues = [];
  for (const blk of blocks) {
    const lines = blk.split('\n').map(l => l.trimEnd()).filter(l => l.trim() !== '');
    if (!lines.length || /^WEBVTT\b/.test(lines[0]) || /^NOTE\b/.test(lines[0]) || /^STYLE\b/.test(lines[0])) continue;
    let idx = 0;
    if (!lines[0].includes('-->') && lines.length >= 2 && lines[1].includes('-->')) idx = 1;
    const timing = lines[idx];
    if (!timing || !timing.includes('-->')) continue;
    const [startRaw, restRaw] = timing.split('-->');
    const start = parseVttTime(startRaw);
    const end = parseVttTime(String(restRaw || '').trim().split(/\s+/)[0]);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const body = lines.slice(idx + 1).join('\n').replace(/<\/?[^>]+>/g, '').trim();
    if (body) cues.push({start, end, text: body});
  }
  return cues;
}

export function findSubtitleCue(cues, time) {
  if (!Array.isArray(cues) || !cues.length || !Number.isFinite(time)) return '';
  for (const c of cues) {
    if (time >= c.start && time < c.end) return c.text;
  }
  return '';
}

async function fetchVtt(url, fetchImpl) {
  if (!url || typeof fetchImpl !== 'function') return null;
  try {
    const res = await fetchImpl(url, {cache: 'no-cache'});
    if (!res || !res.ok) return null;
    if (mediaType(res.headers?.get?.('content-type')) === 'text/html') return null;
    const txt = await res.text();
    const cues = parseVtt(txt);
    return cues.length ? cues : null;
  } catch {
    return null;
  }
}

// Loads stop-motion.<lang>.vtt; falls back to zh-TW when the requested language's VTT is not yet available.
export async function loadStopMotionSubtitles(videoUrl, lang = getLang(), fetchImpl = globalThis.fetch) {
  const code = stopMotionSubtitleLang(lang);
  const primaryUrl = stopMotionSubtitleUrl(videoUrl, code);
  const primaryCues = await fetchVtt(primaryUrl, fetchImpl);
  if (primaryCues) return {url: primaryUrl, lang: code, cues: primaryCues};
  if (code !== 'zh-TW') {
    const fallbackUrl = stopMotionSubtitleUrl(videoUrl, 'zh-TW');
    const fallbackCues = await fetchVtt(fallbackUrl, fetchImpl);
    if (fallbackCues) return {url: fallbackUrl, lang: 'zh-TW', cues: fallbackCues};
  }
  return {url: '', lang: code, cues: []};
}

export function stopMotionHeroButtonHtml() {
  return '<button type="button" class="btn-soft stopmo-jump" data-jump-stopmo>🎬 定格動畫</button>';
}

// `theatre: true` renders it as the theatre's stage (it replaces the static video / narrated stage there).
export function stopMotionSectionHtml(info, {theatre = false, lang} = {}) {
  if (!info) return '';
  const src = escHtml(info.videoUrl);
  const poster = info.posterUrl ? ` poster="${escHtml(info.posterUrl)}"` : '';
  const vttLang = stopMotionSubtitleLang(lang);
  const trackUrl = stopMotionSubtitleUrl(info.videoUrl, vttLang);
  const trackLabel = stopMotionSubtitleLabel(vttLang);
  const trackHtml = trackUrl
    ? `\n          <track kind="subtitles" src="${escHtml(trackUrl)}" srclang="${escHtml(vttLang)}" label="${escHtml(trackLabel)}">`
    : '';
  const head = theatre
    ? `<p class="eyebrow">分段故事劇場</p>
        <h2 id="stopmo-heading">🎬 定格動畫</h2>
        <p class="stopmo-lead">本篇劇場改用定格動畫播放完整故事，支援依頁面語言顯示外掛字幕。</p>
        <p class="stopmo-lead">播完會接續經文與禱告（可在上方勾選開關）。</p>`
    : `<p class="eyebrow">故事短片</p>
        <h2 id="stopmo-heading">🎬 定格動畫</h2>
        <p class="stopmo-lead">用一段定格動畫再看一次這個故事，支援依頁面語言顯示外掛字幕。</p>`;
  return `
    <section id="stop-motion" class="stopmo-section${theatre ? ' stopmo-stage' : ''}" tabindex="-1" aria-labelledby="stopmo-heading">
      <div class="stopmo-head">
        ${head}
      </div>
      <div class="stopmo-frame">
        <video id="stop-motion-video" controls playsinline preload="metadata"${poster}>
          <source src="${src}" type="video/mp4">${trackHtml}
          <a href="${src}">下載影片</a>
        </video>
        <div class="stopmo-sub-bar" data-stopmo-sub aria-live="off" hidden></div>
      </div>
      <div class="stopmo-meta">
        <p class="stopmo-credit">${escHtml(info.credit)}</p>
        <div class="stopmo-actions">
          <button type="button" class="btn-soft stopmo-sub-toggle" data-stopmo-sub-toggle aria-pressed="true">💬 字幕：開</button>
          <a class="btn-soft stopmo-download" href="${src}" download="${escHtml(info.downloadName)}">⬇️ 下載影片</a>
        </div>
      </div>
    </section>`;
}

// Keeps the stop-motion video's position across innerHTML re-renders, drives the custom VTT
// subtitle bar on timeupdate (with iOS native fullscreen <track> fallback), and stops it fighting other playback.
export function createStopMotionPlayer(root, {onPlay = () => {}, getLang: readLang = getLang, fetchImpl = globalThis.fetch} = {}) {
  let saved = null;
  let resumeWanted = false;
  let subsEnabled = true;
  const vttCache = new Map();
  const boundVideos = new WeakSet();
  const video = () => root.querySelector(VIDEO_SELECTOR);

  function videoSourceUrl(v) {
    return v?.currentSrc || v?.getAttribute?.('src') || v?.querySelector?.('source')?.getAttribute?.('src') || '';
  }

  function setNativeTrackMode(v, mode) {
    const tracks = v?.textTracks;
    if (!tracks || !tracks.length) return;
    for (let i = 0; i < tracks.length; i++) {
      try { tracks[i].mode = mode; } catch { /* ignore */ }
    }
  }

  function updateToggleButton() {
    const btn = root.querySelector?.('[data-stopmo-sub-toggle]');
    if (!btn) return;
    btn.setAttribute?.('aria-pressed', String(subsEnabled));
    const lang = stopMotionSubtitleLang(readLang());
    if (lang === 'en') {
      btn.textContent = subsEnabled ? '💬 Subtitles: On' : '💬 Subtitles: Off';
    } else if (lang === 'zh-Hans') {
      btn.textContent = subsEnabled ? '💬 字幕：开' : '💬 字幕：关';
    } else {
      btn.textContent = subsEnabled ? '💬 字幕：開' : '💬 字幕：關';
    }
  }

  function renderCue(v) {
    const bar = root.querySelector?.('[data-stopmo-sub]');
    if (!bar) return;
    if (!v || !subsEnabled) {
      bar.textContent = '';
      bar.hidden = true;
      return;
    }
    const key = `${videoSourceUrl(v)}|${stopMotionSubtitleLang(readLang())}`;
    const entry = vttCache.get(key);
    const text = entry?.cues ? findSubtitleCue(entry.cues, v.currentTime || 0) : '';
    bar.textContent = text;
    bar.hidden = !text;
  }

  function ensureSubtitles(v) {
    if (!v) return;
    setNativeTrackMode(v, 'hidden');
    if (!boundVideos.has(v)) {
      boundVideos.add(v);
      // iOS Safari native fullscreen hides HTML overlays; enable native <track> there and hide on exit.
      v.addEventListener?.('webkitbeginfullscreen', () => {
        setNativeTrackMode(v, subsEnabled ? 'showing' : 'disabled');
      });
      v.addEventListener?.('webkitendfullscreen', () => {
        setNativeTrackMode(v, 'hidden');
        renderCue(v);
      });
    }
    updateToggleButton();
    const srcUrl = videoSourceUrl(v);
    if (!srcUrl) return;
    const lang = stopMotionSubtitleLang(readLang());
    const key = `${srcUrl}|${lang}`;
    if (vttCache.has(key)) {
      renderCue(v);
      return;
    }
    const entry = {cues: [], loading: true};
    vttCache.set(key, entry);
    loadStopMotionSubtitles(srcUrl, lang, fetchImpl).then(res => {
      entry.cues = res.cues;
      entry.loading = false;
      if (res.url) {
        const trackEl = v.querySelector?.('track');
        if (trackEl && trackEl.getAttribute?.('src') !== res.url) {
          trackEl.setAttribute?.('src', res.url);
          trackEl.setAttribute?.('srclang', res.lang);
          trackEl.setAttribute?.('label', stopMotionSubtitleLabel(res.lang));
        }
      }
      renderCue(v);
    });
  }

  root.addEventListener('play', e => {
    const target = e.target;
    if (!(target instanceof HTMLMediaElement)) return;
    if (target.matches(VIDEO_SELECTOR)) {
      root.querySelectorAll('video, audio').forEach(m => { if (m !== target && !m.paused) m.pause(); });
      ensureSubtitles(target);
      onPlay();
    } else {
      pause();
    }
  }, true);

  root.addEventListener('loadedmetadata', e => {
    if (e.target?.matches?.(VIDEO_SELECTOR)) ensureSubtitles(e.target);
  }, true);

  root.addEventListener('timeupdate', e => {
    if (e.target?.matches?.(VIDEO_SELECTOR)) renderCue(e.target);
  }, true);

  root.addEventListener('seeked', e => {
    if (e.target?.matches?.(VIDEO_SELECTOR)) renderCue(e.target);
  }, true);

  root.addEventListener('click', e => {
    const btn = e.target?.closest?.('[data-stopmo-sub-toggle]');
    if (!btn) return;
    subsEnabled = !subsEnabled;
    updateToggleButton();
    const v = video();
    renderCue(v);
  });

  function capture() {
    const v = video();
    saved = v ? {time: v.currentTime || 0, playing: !v.paused && !v.ended} : null;
  }
  function restore() {
    const v = video();
    if (v) ensureSubtitles(v);
    const state = saved;
    saved = null;
    if (!v || !state) return;
    resumeWanted = state.playing;
    const apply = () => {
      if (state.time > 0) { try { v.currentTime = state.time; } catch { /* ignore */ } }
      renderCue(v);
      if (resumeWanted && v.isConnected && v.paused) v.play().catch(() => {});
      resumeWanted = false;
    };
    if (v.readyState >= 1) apply(); else v.addEventListener('loadedmetadata', apply, {once: true});
  }
  function pause() {
    resumeWanted = false;
    const v = video();
    if (v && !v.paused) v.pause();
  }
  return {capture, restore, pause, ensureSubtitles};
}

export function scrollToStopMotion(root) {
  const section = root.querySelector('#stop-motion');
  if (!section) return;
  section.focus({preventScroll: true});
  // Leave room for the sticky site header, which is much taller on phones.
  const header = document.querySelector('.header');
  const offset = (header ? Math.max(0, header.getBoundingClientRect().bottom) : 0) + 12;
  window.scrollTo({top: Math.max(0, section.getBoundingClientRect().top + window.scrollY - offset)});
}
