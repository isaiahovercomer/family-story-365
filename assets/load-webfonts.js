// Google Fonts (Noto Serif TC + Zen Maru Gothic) used to start ~180 slice requests (~4.5 MB) during
// first paint and competed with the story images. The page renders immediately with the system fallback
// stack (font-display: swap behaviour); the web fonts are requested only after the page and its visible
// images have finished, at low priority. Berkshire Swash is served locally (subset, 28 KB).
const HREF = 'https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@500;700;900&family=Zen+Maru+Gothic:wght@500;700&display=swap';

function inject() {
  if (document.querySelector('link[data-webfonts]')) return;
  for (const host of ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']) {
    const pre = document.createElement('link');
    pre.rel = 'preconnect';
    pre.href = host;
    if (host.includes('gstatic')) pre.crossOrigin = '';
    document.head.append(pre);
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = HREF;
  link.setAttribute('data-webfonts', '');
  document.head.append(link);
}

function visibleImagesSettled() {
  const pending = [...document.images].filter(img => !img.complete && img.getBoundingClientRect().top < innerHeight);
  const loaded = pending.map(img => new Promise(resolve => {
    img.addEventListener('load', resolve, {once: true});
    img.addEventListener('error', resolve, {once: true});
  }));
  return Promise.race([Promise.all(loaded), new Promise(resolve => setTimeout(resolve, 8000))]);
}

function schedule() {
  const start = () => visibleImagesSettled().then(() => {
    if ('requestIdleCallback' in window) requestIdleCallback(inject, {timeout: 3000});
    else setTimeout(inject, 300);
  });
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, {once: true});
}
schedule();
