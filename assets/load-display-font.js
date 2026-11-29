// The versioned URL must change whenever the licensed font binary changes.
const fontURL = new URL('./fonts/Bakudai-Regular-05385cf0.woff2', import.meta.url).href;
const cacheName = 'family-story-365-display-font-v1';

async function activateFont() {
  if (!document.fonts || typeof FontFace === 'undefined') return;
  let cache;
  let response;
  try {
    cache = await caches.open(cacheName);
    response = await cache.match(fontURL);
  } catch { /* The browser can load the font without persistent storage. */ }
  const fromCache = Boolean(response);
  response ??= await fetch(fontURL);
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

function scheduleFont() {
  const start = () => activateFont().catch(() => {});
  if ('requestIdleCallback' in window) window.requestIdleCallback(start, {timeout: 1500});
  else setTimeout(start, 0);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', scheduleFont, {once: true});
} else {
  scheduleFont();
}
