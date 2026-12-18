// 定格動畫（stop-motion）section shown on a story page when the story folder has stop-motion.mp4.
// Cloudflare Pages answers missing files with the SPA fallback (HTTP 200, text/html), so presence
// is decided by the response Content-Type, never by res.ok alone.

export const STOP_MOTION_DEFAULTS = Object.freeze({
  video: 'stop-motion.mp4',
  poster: 'stop-motion-poster.jpg',
  credit: '動畫製作：lemo-animi by Lemomo（CC BY-NC）'
});
const VIDEO_EXTS = ['mp4'];
const POSTER_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const VIDEO_SELECTOR = '#stop-motion-video';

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

export function stopMotionHeroButtonHtml() {
  return '<button type="button" class="btn-soft stopmo-jump" data-jump-stopmo>🎬 定格動畫</button>';
}

// `theatre: true` renders it as the theatre's stage (it replaces the static video / narrated stage there).
export function stopMotionSectionHtml(info, {theatre = false} = {}) {
  if (!info) return '';
  const src = escHtml(info.videoUrl);
  const poster = info.posterUrl ? ` poster="${escHtml(info.posterUrl)}"` : '';
  const head = theatre
    ? `<p class="eyebrow">分段故事劇場</p>
        <h2 id="stopmo-heading">🎬 定格動畫</h2>
        <p class="stopmo-lead">本篇劇場改用定格動畫播放完整故事，影片已內嵌中文字幕。</p>
        <p class="stopmo-lead">播完會接續經文與禱告（可在上方勾選開關）。</p>`
    : `<p class="eyebrow">故事短片</p>
        <h2 id="stopmo-heading">🎬 定格動畫</h2>
        <p class="stopmo-lead">用一段定格動畫再看一次這個故事，影片已內嵌中文字幕。</p>`;
  return `
    <section id="stop-motion" class="stopmo-section${theatre ? ' stopmo-stage' : ''}" tabindex="-1" aria-labelledby="stopmo-heading">
      <div class="stopmo-head">
        ${head}
      </div>
      <div class="stopmo-frame">
        <video id="stop-motion-video" controls playsinline preload="metadata"${poster}>
          <source src="${src}" type="video/mp4">
          <a href="${src}">下載影片</a>
        </video>
      </div>
      <div class="stopmo-meta">
        <p class="stopmo-credit">${escHtml(info.credit)}</p>
        <a class="btn-soft stopmo-download" href="${src}" download="${escHtml(info.downloadName)}">⬇️ 下載影片</a>
      </div>
    </section>`;
}

// Keeps the stop-motion video's position across innerHTML re-renders and stops it fighting other playback.
export function createStopMotionPlayer(root, {onPlay = () => {}} = {}) {
  let saved = null;
  let resumeWanted = false;
  const video = () => root.querySelector(VIDEO_SELECTOR);

  root.addEventListener('play', e => {
    const target = e.target;
    if (!(target instanceof HTMLMediaElement)) return;
    if (target.matches(VIDEO_SELECTOR)) {
      root.querySelectorAll('video, audio').forEach(m => { if (m !== target && !m.paused) m.pause(); });
      onPlay();
    } else {
      pause();
    }
  }, true);

  function capture() {
    const v = video();
    saved = v ? {time: v.currentTime || 0, playing: !v.paused && !v.ended} : null;
  }
  function restore() {
    const v = video();
    const state = saved;
    saved = null;
    if (!v || !state) return;
    resumeWanted = state.playing;
    const apply = () => {
      if (state.time > 0) { try { v.currentTime = state.time; } catch { /* ignore */ } }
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
  return {capture, restore, pause};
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
