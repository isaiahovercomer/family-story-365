// The versioned URL must change whenever the licensed font binary changes.
const fontURL = new URL('./fonts/Bakudai-Regular-edb1329d.woff2', import.meta.url).href;
const cacheName = 'family-story-365-display-font-v2';

// The 6.5 MB decorative face is only an enhancement (the CSS stack falls back to LiSu / DFKai-SB /
// Noto Serif TC, like font-display: swap). Never let it compete with first paint or story images.
const isHansPage = () => document.documentElement.lang === 'zh-Hans';
function slowNetwork() {
  const c = navigator.connection;
  return Boolean(c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || '')));
}

async function cachedFont() {
  try {
    const cache = await caches.open(cacheName);
    return {cache, response: await cache.match(fontURL)};
  } catch { return {}; } /* The browser can load the font without persistent storage. */
}

async function activateFont(cached) {
  if (!document.fonts || typeof FontFace === 'undefined') return;
  // zh-Hans swaps --font-art to LXGW WenKai, so Bakudai would never be used there.
  if (isHansPage()) return;
  let {cache, response} = cached || await cachedFont();
  const fromCache = Boolean(response);
  if (!response && slowNetwork()) return;
  response ??= await fetch(fontURL, {priority: 'low'});
  if (!response.ok) return;
  const bytes = await response.arrayBuffer();
  const face = new FontFace('Family Display', bytes);
  try {
    await face.load();
  } catch (error) {
    if (fromCache) await cache.delete(fontURL);
    throw error;
  }
  document.fonts.add(face);
  document.documentElement.classList.add('display-font-ready');
  if (cache && !fromCache) {
    await cache.put(fontURL, new Response(bytes, {headers: {'Content-Type': 'font/woff2'}}));
  }
}

function idle(fn, timeout) {
  if ('requestIdleCallback' in window) window.requestIdleCallback(fn, {timeout});
  else setTimeout(fn, 0);
}

// Resolves once the images currently on screen (story covers, scenes) have loaded, capped at 15 s.
function visibleImagesSettled() {
  const pending = [...document.images].filter(img => !img.complete && img.getBoundingClientRect().top < innerHeight);
  const loaded = pending.map(img => new Promise(resolve => {
    img.addEventListener('load', resolve, {once: true});
    img.addEventListener('error', resolve, {once: true});
  }));
  return Promise.race([Promise.all(loaded), new Promise(resolve => setTimeout(resolve, 15000))]);
}

// Already cached: apply at the first idle moment (no network). Otherwise wait until the page and its
// first images have finished loading, then download in the background at low priority.
async function scheduleFont() {
  const cached = await cachedFont();
  const start = () => activateFont(cached).catch(() => {});
  if (cached.response) { idle(start, 1500); return; }
  const afterLoad = () => setTimeout(() => visibleImagesSettled().then(() => idle(start, 10000)), 3000);
  if (document.readyState === 'complete') afterLoad();
  else window.addEventListener('load', afterLoad, {once: true});
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { scheduleFont(); }, {once: true});
} else {
  scheduleFont();
}
