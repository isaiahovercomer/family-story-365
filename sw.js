const CACHE_NAME = 'family-story-365-shell-v39';
const OFFLINE_STORIES_CACHE = 'family-story-365-offline-stories-v1';
// Lightweight core shell only. Never precache the 6.5 MB display font (load-display-font.js keeps it
// in its own cache after first paint) or story media; those are fetched on demand.
const SHELL_ASSETS = [
  './',
  './index.html',
  './story.html',
  './book.html',
  './manifest.webmanifest',
  './assets/site.css?v=5',
  './assets/book-experience.css?v=3',
  './assets/auth-admin.css?v=2',
  './assets/auth-admin.js',
  './assets/i18n.js',
  './assets/i18n-en.json',
  './assets/catalog.js',
  './assets/backup.js',
  './assets/book-experience.js',
  './assets/stop-motion.js',
  './assets/viewing-display.js',
  './assets/faith-reading.js',
  './assets/pwa-features.js',
  './assets/load-display-font.js',
  './assets/load-webfonts.js',
  './assets/swr-cache.js',
  './assets/nav-prefetch.js',
  './assets/app-icon-v2-192.png',
  './assets/apple-touch-icon-v2.png',
  './assets/favicon-v2.png',
  './stories/index.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // cache: 'reload' bypasses the HTTP cache so a new shell version never re-caches stale files.
      .then(cache => cache.addAll(SHELL_ASSETS.map(url => new Request(url, {cache: 'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('family-story-365-shell-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  // Network-first for HTML & JSON so updates appear immediately; fallback to cache offline
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.json')) {
    event.respondWith(
      fetch(event.request)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            const scope = new URL(self.registration.scope);
            const route = url.pathname.slice(scope.pathname.length);
            const shell = {'': 'index.html', 'index': 'index.html', 'index.html': 'index.html',
              'story': 'story.html', 'story.html': 'story.html',
              'book': 'book.html', 'book.html': 'book.html'}[route];
            if (shell) {
              const page = await caches.match(new URL(shell, scope).href);
              if (page) return page;
            }
          }
          const isEnReq = url.searchParams.get('lang') === 'en';
          return new Response(
            isEnReq
              ? 'This content has not been saved for offline reading yet. Please reconnect and try again.'
              : '此內容尚未離線保存，請連線後再試。',
            { status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'} }
          );
        })
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(clients => {
      for (const client of clients) {
        if ('focus' in client) return client.focus();
      }
      return self.clients.openWindow('./index.html');
    })
  );
});

