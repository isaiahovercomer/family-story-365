// Stale-While-Revalidate cache for the story catalog and story JSON.
// A cached copy (memory first, then localStorage) is returned immediately and refreshed
// in the background; the fresh copy is used on the next visit. Only successful JSON is stored.
const PREFIX = 'family-story-365-swr-v1:';
const INDEX_KEY = `${PREFIX}__index`;
// localStorage is shared with reading progress, stars and favourites, so keep a hard budget
// (UTF-16 chars) and evict the least recently used entries before touching user data.
const MAX_TOTAL_CHARS = 1_500_000;
const MAX_ENTRY_CHARS = 400_000;
const MAX_ENTRIES = 60;
const memory = new Map();
const inflight = new Map();

function storage() {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function keyFor(url) {
  return PREFIX + new URL(url, location.href).pathname;
}

function readIndex(ls) {
  try {
    const list = JSON.parse(ls.getItem(INDEX_KEY));
    return Array.isArray(list) ? list.filter(e => e && typeof e.k === 'string' && Number.isFinite(e.n)) : [];
  } catch { return []; }
}

function evict(ls, index, needed) {
  index.sort((a, b) => a.t - b.t);
  let total = index.reduce((sum, e) => sum + e.n, 0);
  while (index.length && (total + needed > MAX_TOTAL_CHARS || index.length >= MAX_ENTRIES)) {
    const old = index.shift();
    total -= old.n;
    try { ls.removeItem(old.k); } catch { /* ignore */ }
  }
}

function persist(key, text) {
  const ls = storage();
  if (!ls || text.length > MAX_ENTRY_CHARS) return;
  const index = readIndex(ls).filter(e => e.k !== key);
  evict(ls, index, text.length);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      ls.setItem(key, text);
      index.push({k: key, n: text.length, t: Date.now()});
      ls.setItem(INDEX_KEY, JSON.stringify(index));
      return;
    } catch {
      // Quota exceeded: drop the oldest cached JSON (never user data) and retry.
      if (!index.length) break;
      const old = index.shift();
      try { ls.removeItem(old.k); } catch { /* ignore */ }
    }
  }
  try { ls.removeItem(key); ls.setItem(INDEX_KEY, JSON.stringify(index)); } catch { /* ignore */ }
}

function touch(key) {
  const ls = storage();
  if (!ls) return;
  try {
    const index = readIndex(ls);
    const entry = index.find(e => e.k === key);
    if (entry) { entry.t = Date.now(); ls.setItem(INDEX_KEY, JSON.stringify(index)); }
  } catch { /* ignore */ }
}

function readCachedText(key) {
  if (memory.has(key)) return memory.get(key);
  const ls = storage();
  if (!ls) return null;
  try {
    const text = ls.getItem(key);
    if (typeof text === 'string' && text) {
      memory.set(key, text);
      touch(key);
      return text;
    }
  } catch { /* ignore */ }
  return null;
}

function revalidate(url, key) {
  if (inflight.has(key)) return inflight.get(key);
  const task = fetch(url, {cache: 'no-cache'}).then(async res => {
    if (!res.ok) return null;
    const type = res.headers.get('content-type') || '';
    if (/text\/html/i.test(type)) return null;
    const text = await res.text();
    JSON.parse(text); // never cache a broken payload
    memory.set(key, text);
    persist(key, text);
    return text;
  }).catch(() => null).finally(() => inflight.delete(key));
  inflight.set(key, task);
  return task;
}

function jsonResponse(text, fromCache) {
  return {
    ok: true,
    status: 200,
    fromCache,
    headers: {get: name => (/content-type/i.test(name) ? 'application/json' : null)},
    json: async () => JSON.parse(text),
    text: async () => text
  };
}

// Drop-in replacement for fetch(url) for same-origin JSON. Returns a Response-like object.
export async function swrFetch(url) {
  const key = keyFor(url);
  const cached = readCachedText(key);
  if (cached) {
    revalidate(url, key);
    return jsonResponse(cached, true);
  }
  const text = await revalidate(url, key);
  if (text) return jsonResponse(text, false);
  return fetch(url, {cache: 'no-cache'}); // surface the real status/error to the caller
}

// Warm the cache ahead of navigation (hover / touchstart / idle). Skips work already cached in this page.
export function prefetchJson(url) {
  const key = keyFor(url);
  if (memory.has(key) || inflight.has(key)) return inflight.get(key) || Promise.resolve(memory.get(key));
  return revalidate(url, key);
}
