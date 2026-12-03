import {isEn, t} from './i18n.js';

const PSEUDO_CLASS = 'is-viewing-fullscreen';
const PAGE_CLASS = 'viewing-display-active';
const MIRROR_TIP = '目前這個瀏覽器沒有直接投影功能，已先幫你進入全螢幕。請再用系統的螢幕鏡像接到電視：iPhone 或 iPad 從控制中心點「螢幕鏡像」；Android 可用螢幕投放；Windows 按 Windows 鍵加 K；Mac 從控制中心點「螢幕鏡像」。';

let installed = false;
let keepFullscreen = false;
let activeHost = null;
let tipTimer = 0;
const listeners = [];

function docOf(el, fallback) {
  return el?.ownerDocument || fallback || (typeof document !== 'undefined' ? document : null);
}

function esc(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export const SPEED_RATES = [0.5, 0.8, 1, 1.15];
export function speedLabel(rate, en = false) {
  if (rate === 0.5) return en ? '0.5×' : '0.5 倍';
  return `${rate === 1 ? '1.0' : rate}×`;
}
// Optional narration-speed chips for hosts that play audio (usable in full screen, where the page settings bar is hidden).
export function speedControlHtml(rate, en = false) {
  const chips = SPEED_RATES.map(v => `<button type="button" class="viewing-speed-btn${v === rate ? ' active' : ''}" data-speed="${v}" aria-pressed="${v === rate}">${speedLabel(v, en)}</button>`).join('');
  const name = en ? 'Narration speed' : '朗讀速度';
  return `<div class="viewing-speed" role="group" aria-label="${name}"><span class="viewing-speed-label">${en ? 'Speed' : '語速'}</span>${chips}</div>`;
}

export function viewingToolbarHtml(label = '觀看畫面', rate = null) {
  const speed = SPEED_RATES.includes(rate) ? speedControlHtml(rate, typeof isEn === 'function' && isEn()) : '';
  if (typeof isEn === 'function' && isEn()) {
    const enLabel = label === '觀看畫面' ? 'Story View' : t(label);
    const safeEn = esc(enLabel);
    return `<div class="viewing-display-toolbar">
    <button type="button" class="viewing-display-btn" data-viewing-fullscreen aria-label="Show ${safeEn} in full screen">Full Screen</button>
    <button type="button" class="viewing-display-btn" data-viewing-cast aria-label="Cast ${safeEn} to a TV or external screen">Cast to TV</button>
    ${speed}
  </div>
  <button type="button" class="viewing-display-exit" data-viewing-exit hidden aria-label="Exit Full Screen">Exit Full Screen</button>
  <p class="viewing-display-tip" data-viewing-tip hidden role="status" aria-live="polite"></p>`;
  }
  const safe = esc(label);
  return `<div class="viewing-display-toolbar">
    <button type="button" class="viewing-display-btn" data-viewing-fullscreen aria-label="將${safe}以全螢幕顯示">全螢幕</button>
    <button type="button" class="viewing-display-btn" data-viewing-cast aria-label="將${safe}一鍵投影到電視或其他螢幕">一鍵投影</button>
    ${speed}
  </div>
  <button type="button" class="viewing-display-exit" data-viewing-exit hidden aria-label="退出全螢幕">退出全螢幕</button>
  <p class="viewing-display-tip" data-viewing-tip hidden role="status" aria-live="polite"></p>`;
}

export function detectCapabilities(env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  const doc = env.document || {};
  const elProto = env.Element?.prototype || {};
  const videoProto = env.HTMLVideoElement?.prototype || {};
  const nav = env.navigator || {};
  const hasNative = Boolean(
    doc.fullscreenEnabled ||
    doc.webkitFullscreenEnabled ||
    typeof elProto.requestFullscreen === 'function' ||
    typeof elProto.webkitRequestFullscreen === 'function' ||
    typeof elProto.webkitRequestFullScreen === 'function'
  );
  const hasVideoWebkit = Boolean(typeof videoProto.webkitEnterFullscreen === 'function');
  const hasRemote = Boolean(videoProto.remote || typeof videoProto.webkitShowPlaybackTargetPicker === 'function');
  const hasAirPlay = Boolean(typeof videoProto.webkitShowPlaybackTargetPicker === 'function');
  const hasPresentation = Boolean(nav.presentation && typeof env.PresentationRequest === 'function');
  return {
    nativeFullscreen: hasNative,
    videoWebkitFullscreen: hasVideoWebkit,
    remotePlayback: hasRemote,
    airPlayPicker: hasAirPlay,
    presentation: hasPresentation
  };
}

export function fullscreenElementOf(doc) {
  if (!doc) return null;
  return doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement || null;
}

function hostVideo(host) {
  if (!host) return null;
  if (typeof host.matches === 'function' ? host.matches('video') : host.tagName === 'VIDEO') return host;
  return host.querySelector?.('video') || null;
}

function isPseudo(host) {
  return Boolean(host?.classList?.contains(PSEUDO_CLASS));
}

export function isFullscreenHost(host, doc = docOf(host)) {
  if (!host) return false;
  if (isPseudo(host)) return true;
  const current = fullscreenElementOf(doc);
  if (current === host || (current && host.contains?.(current))) return true;
  const video = hostVideo(host);
  return Boolean(video?.webkitDisplayingFullscreen);
}

function syncHostChrome(host, doc = docOf(host)) {
  if (!host) return;
  const on = isFullscreenHost(host, doc);
  const exitBtn = host.querySelector?.('[data-viewing-exit]');
  const fsBtn = host.querySelector?.('[data-viewing-fullscreen]');
  if (exitBtn) exitBtn.hidden = !on;
  if (fsBtn) {
    if (typeof isEn === 'function' && isEn()) {
      const rawLabel = host.getAttribute('data-viewing-label');
      const enLabel = rawLabel ? t(rawLabel) : 'Story View';
      fsBtn.textContent = on ? 'Exit Full Screen' : 'Full Screen';
      fsBtn.setAttribute('aria-label', on ? 'Exit Full Screen' : `Show ${enLabel} in full screen`);
    } else {
      fsBtn.textContent = on ? '退出全螢幕' : '全螢幕';
      fsBtn.setAttribute('aria-label', on ? '退出全螢幕' : `將${host.getAttribute('data-viewing-label') || '觀看畫面'}以全螢幕顯示`);
    }
  }
  host.setAttribute('data-viewing-active', on ? 'true' : 'false');
}

function setPageState(doc, on) {
  const root = doc?.documentElement;
  const body = doc?.body;
  root?.classList.toggle(PAGE_CLASS, on);
  body?.classList.toggle(PAGE_CLASS, on);
}

function enterPseudo(host, doc = docOf(host)) {
  if (!host) return 'pseudo';
  host.classList.add(PSEUDO_CLASS);
  activeHost = host;
  keepFullscreen = true;
  setPageState(doc, true);
  syncHostChrome(host, doc);
  host.querySelector?.('[data-viewing-exit]')?.focus?.();
  return 'pseudo';
}

export function exitPseudo(host, doc = docOf(host)) {
  const target = host || doc?.querySelector?.(`.${PSEUDO_CLASS}`) || activeHost;
  if (target?.classList) target.classList.remove(PSEUDO_CLASS);
  if (doc) {
    doc.querySelectorAll?.(`.${PSEUDO_CLASS}`).forEach(el => el.classList.remove(PSEUDO_CLASS));
  }
  setPageState(doc, false);
  if (target) syncHostChrome(target, doc);
  if (activeHost === target) activeHost = null;
}

export async function requestFullscreenOn(host, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  const doc = docOf(host, env.document);
  if (!host) return 'none';
  const request = host.requestFullscreen || host.webkitRequestFullscreen || host.webkitRequestFullScreen;
  if (typeof request === 'function' && (doc.fullscreenEnabled !== false || doc.webkitFullscreenEnabled)) {
    try {
      await request.call(host);
      activeHost = host;
      keepFullscreen = true;
      syncHostChrome(host, doc);
      return 'native';
    } catch {
      /* fall through */
    }
  }
  const video = hostVideo(host);
  if (video && typeof video.webkitEnterFullscreen === 'function') {
    try {
      video.webkitEnterFullscreen();
      activeHost = host;
      keepFullscreen = true;
      syncHostChrome(host, doc);
      return 'video-webkit';
    } catch {
      /* fall through */
    }
  }
  return enterPseudo(host, doc);
}

export async function exitFullscreenOf(host, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  const doc = docOf(host, env.document);
  keepFullscreen = false;
  const current = fullscreenElementOf(doc);
  if (current) {
    const exit = doc.exitFullscreen || doc.webkitExitFullscreen || doc.webkitCancelFullScreen;
    if (typeof exit === 'function') {
      try { await exit.call(doc); } catch { /* ignore */ }
    }
  }
  const video = hostVideo(host) || hostVideo(activeHost);
  if (video?.webkitDisplayingFullscreen && typeof video.webkitExitFullscreen === 'function') {
    try { video.webkitExitFullscreen(); } catch { /* ignore */ }
  }
  exitPseudo(host, doc);
  if (host) syncHostChrome(host, doc);
  activeHost = isFullscreenHost(host, doc) ? host : null;
}

export async function toggleFullscreen(host, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  if (isFullscreenHost(host, env.document)) {
    await exitFullscreenOf(host, env);
    return 'exited';
  }
  return requestFullscreenOn(host, env);
}

function hideTip(host) {
  if (tipTimer) {
    clearTimeout(tipTimer);
    tipTimer = 0;
  }
  const tip = host?.querySelector?.('[data-viewing-tip]');
  if (tip) {
    tip.hidden = true;
    tip.textContent = '';
  }
}

export function showMirrorTip(host, message = MIRROR_TIP) {
  const tip = host?.querySelector?.('[data-viewing-tip]');
  if (!tip) return;
  if (typeof isEn === 'function' && isEn()) {
    const msg = message === MIRROR_TIP ? t(MIRROR_TIP) : message;
    tip.innerHTML = `${esc(msg)} <button type="button" class="viewing-display-tip-close" data-viewing-tip-close aria-label="Close casting tip">Close</button>`;
  } else {
    tip.innerHTML = `${esc(message)} <button type="button" class="viewing-display-tip-close" data-viewing-tip-close aria-label="關閉投影提示">關閉</button>`;
  }
  tip.hidden = false;
  if (tipTimer) clearTimeout(tipTimer);
  tipTimer = setTimeout(() => hideTip(host), 12000);
}

async function tryRemotePlayback(video) {
  if (video?.remote && typeof video.remote.prompt === 'function') {
    await video.remote.prompt();
    return 'remote-playback';
  }
  if (typeof video?.webkitShowPlaybackTargetPicker === 'function') {
    video.webkitShowPlaybackTargetPicker();
    return 'airplay-picker';
  }
  return null;
}

async function tryPresentation(env, url) {
  const PresentationRequest = env.PresentationRequest;
  if (typeof PresentationRequest !== 'function') return null;
  const request = new PresentationRequest([url]);
  await request.start();
  return 'presentation';
}

export function isUserCancel(error) {
  const name = error?.name || '';
  return name === 'AbortError' || name === 'NotAllowedError';
}

export async function projectHost(host, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  const video = hostVideo(host);
  try {
    const remote = await tryRemotePlayback(video);
    if (remote) return remote;
  } catch (error) {
    if (isUserCancel(error)) return 'cancelled';
  }
  try {
    const href = env.location?.href || host?.ownerDocument?.defaultView?.location?.href;
    if (href) {
      const presented = await tryPresentation(env, href);
      if (presented) return presented;
    }
  } catch (error) {
    if (isUserCancel(error)) return 'cancelled';
  }
  await requestFullscreenOn(host, env);
  showMirrorTip(host);
  return 'fullscreen-fallback';
}

function hostFromEvent(event) {
  const start = event.target?.closest?.('[data-viewing-host], [data-viewing-fullscreen], [data-viewing-cast], [data-viewing-exit], [data-viewing-tip-close]');
  if (!start) return { host: null, control: null };
  const host = start.closest?.('[data-viewing-host]') || start;
  return { host, control: start };
}

export function handleViewingClick(event, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  const { host, control } = hostFromEvent(event);
  if (!host || !control) return Promise.resolve(null);
  if (control.closest?.('[data-viewing-tip-close]') || control.matches?.('[data-viewing-tip-close]')) {
    event.preventDefault();
    hideTip(host);
    return Promise.resolve('tip-closed');
  }
  if (control.closest?.('[data-viewing-exit]') || control.matches?.('[data-viewing-exit]')) {
    event.preventDefault();
    return exitFullscreenOf(host, env).then(() => 'exited');
  }
  if (control.closest?.('[data-viewing-fullscreen]') || control.matches?.('[data-viewing-fullscreen]')) {
    event.preventDefault();
    return toggleFullscreen(host, env);
  }
  if (control.closest?.('[data-viewing-cast]') || control.matches?.('[data-viewing-cast]')) {
    event.preventDefault();
    return projectHost(host, env);
  }
  return Promise.resolve(null);
}

export function handleViewingKeydown(event, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  if (event.key !== 'Escape' && event.key !== 'Esc') return Promise.resolve(null);
  const doc = env.document || docOf(activeHost);
  const host = activeHost || doc?.querySelector?.(`.${PSEUDO_CLASS}, [data-viewing-active="true"]`);
  if (!host || !isFullscreenHost(host, doc)) return Promise.resolve(null);
  event.preventDefault();
  return exitFullscreenOf(host, env).then(() => 'exited');
}

function onFullscreenChange(doc) {
  const current = fullscreenElementOf(doc);
  if (current) {
    activeHost = current.closest?.('[data-viewing-host]') || current;
    keepFullscreen = true;
    syncHostChrome(activeHost, doc);
    return;
  }
  if (activeHost && isPseudo(activeHost)) return;
  keepFullscreen = false;
  if (activeHost) syncHostChrome(activeHost, doc);
  setPageState(doc, false);
  activeHost = null;
}

export function afterViewingRender(root) {
  const doc = docOf(root);
  const hosts = [...(root?.querySelectorAll?.('[data-viewing-host]') || [])];
  if (activeHost && !hosts.includes(activeHost) && !root?.contains?.(activeHost)) {
    const next = hosts.find(host => host.hasAttribute('data-viewing-primary')) || hosts[0];
    activeHost = next || null;
  }
  hosts.forEach(host => syncHostChrome(host, doc));
  if (keepFullscreen && activeHost && !isFullscreenHost(activeHost, doc)) {
    return requestFullscreenOn(activeHost);
  }
}

export function installViewingDisplay(target = typeof document !== 'undefined' ? document : null, env = typeof globalThis !== 'undefined' ? globalThis : {}) {
  if (installed || !target?.addEventListener) return;
  installed = true;
  const doc = target.nodeType === 9 ? target : docOf(target, env.document);
  const click = event => { handleViewingClick(event, env); };
  const key = event => { handleViewingKeydown(event, env); };
  const fs = () => onFullscreenChange(doc);
  target.addEventListener('click', click);
  target.addEventListener('keydown', key);
  doc?.addEventListener('fullscreenchange', fs);
  doc?.addEventListener('webkitfullscreenchange', fs);
  listeners.push(() => {
    target.removeEventListener('click', click);
    target.removeEventListener('keydown', key);
    doc?.removeEventListener('fullscreenchange', fs);
    doc?.removeEventListener('webkitfullscreenchange', fs);
    installed = false;
  });
}

export function _resetViewingDisplayForTests() {
  listeners.splice(0).forEach(fn => fn());
  installed = false;
  keepFullscreen = false;
  activeHost = null;
  if (tipTimer) clearTimeout(tipTimer);
  tipTimer = 0;
}

export const MIRROR_TIP_TEXT = MIRROR_TIP;
