// Make opening a story feel instant: on hover / touchstart / pointerdown / focus over a story link,
// prefetch that story page and warm the SWR cache with that story's JSON. When idle, do the same for the
// first visible story and the reader's code so a first-time visitor's tap does not wait on the network.
import {prefetchJson} from './swr-cache.js';

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const READER_ASSETS = [
  './assets/book-experience.css?v=2',
  './assets/book-experience.js',
  './assets/viewing-display.js',
  './assets/stop-motion.js',
  './assets/faith-reading.js'
];
const hinted = new Set();
const warmed = new Set();

function slowNetwork() {
  const c = navigator.connection;
  return Boolean(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || '')));
}

function hint(href) {
  const url = new URL(href, location.href).href;
  if (hinted.has(url)) return;
  hinted.add(url);
  const link = document.createElement('link');
  link.rel = 'prefetch';
  link.href = url;
  document.head.append(link);
}

function storySlug(anchor) {
  if (!anchor?.href) return null;
  const url = new URL(anchor.href, location.href);
  if (url.origin !== location.origin || !/\/story(?:\.html)?$/.test(url.pathname)) return null;
  const slug = url.searchParams.get('s') || 'ice-cream-money';
  return SLUG.test(slug) ? slug : null;
}

function warm(anchor) {
  const slug = storySlug(anchor);
  if (!slug || warmed.has(slug)) return;
  warmed.add(slug);
  hint(anchor.href); // the exact page URL (query included) so the navigation can reuse it
  prefetchJson(`./stories/${slug}/story.json`);
  prefetchJson(`./stories/${slug}/narration-assets.json`);
  prefetchJson('./stories/index.json');
}

function onIntent(event) {
  const anchor = event.target?.closest?.('a[href]');
  if (anchor) warm(anchor);
}

for (const type of ['pointerdown', 'touchstart', 'focusin']) {
  document.addEventListener(type, onIntent, {passive: true, capture: true});
}
// Hover only where it means intent (mouse), after a short dwell so sweeping the grid stays cheap.
let hoverTimer = 0;
document.addEventListener('pointerover', event => {
  if (event.pointerType !== 'mouse') return;
  clearTimeout(hoverTimer);
  hoverTimer = setTimeout(() => onIntent(event), 80);
}, {passive: true});

function idleWarm() {
  if (slowNetwork()) return;
  for (const href of READER_ASSETS) hint(href);
  // Today's pick / continue-reading cards are the most likely next tap.
  const first = document.querySelector('.spot-card, .story-card');
  if (first) warm(first);
}

function scheduleIdleWarm() {
  const run = () => ('requestIdleCallback' in window ? requestIdleCallback(idleWarm, {timeout: 4000}) : setTimeout(idleWarm, 1500));
  if (document.readyState === 'complete') setTimeout(run, 1200);
  else window.addEventListener('load', () => setTimeout(run, 1200), {once: true});
}
scheduleIdleWarm();
