// Keep existing URLs and offline saves compatible. Only published media use R2.
const MEDIA = /\.(?:mp3|wav|ogg|m4a|mp4|webm|mov|png|jpe?g|webp|svg|vtt)$/i;

export function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value || '');
  if (!match || (!match[1] && !match[2])) return null; // Ignore unsupported/multipart ranges.
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0 || size === 0) return false;
    start = Math.max(0, size - suffix); end = size - 1;
  } else {
    start = Number(match[1]); end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return false;
    end = Math.min(end, size - 1);
  }
  return { offset: start, length: end - start + 1 };
}

export async function onRequest(context) {
  const { request, env } = context;
  const fallback = () => context.next();
  if (!['GET', 'HEAD'].includes(request.method)) return fallback();
  let key;
  try { key = decodeURIComponent(new URL(request.url).pathname).slice(1); }
  catch { return new Response('Bad path', { status: 400 }); }
  if (!key.startsWith('stories/') || !MEDIA.test(key) || key.split('/').some(p => !p || p === '.' || p === '..') || key.includes('\\')) return fallback();
  if (!env.STORY_MEDIA) return fallback();
  try {
    const meta = await env.STORY_MEDIA.head(key);
    if (!meta) return fallback();
    const headers = new Headers();
    meta.writeHttpMetadata(headers);
    headers.set('ETag', meta.httpEtag);
    headers.set('Last-Modified', meta.uploaded.toUTCString());
    headers.set('Accept-Ranges', 'bytes');
    headers.set('Cache-Control', 'public, max-age=3600');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('X-Media-Source', 'r2');
    const noneMatch = request.headers.get('If-None-Match');
    const since = request.headers.get('If-Modified-Since');
    if ((noneMatch && (noneMatch === '*' || noneMatch.split(',').some(v => v.trim().replace(/^W\//, '') === meta.httpEtag.replace(/^W\//, '')))) ||
        (!noneMatch && since && Math.floor(meta.uploaded.getTime() / 1000) <= Math.floor(Date.parse(since) / 1000))) {
      return new Response(null, { status: 304, headers });
    }
    let range = null;
    const ifRange = request.headers.get('If-Range');
    const rangeAllowed = !ifRange || ifRange === meta.httpEtag ||
      (!ifRange.startsWith('W/') && !ifRange.startsWith('"') && Date.parse(ifRange) >= Math.floor(meta.uploaded.getTime() / 1000) * 1000);
    if (request.method === 'GET' && rangeAllowed) range = byteRange(request.headers.get('Range'), meta.size);
    if (range === false) {
      headers.set('Content-Range', `bytes */${meta.size}`);
      return new Response(null, { status: 416, headers });
    }
    headers.set('Content-Length', String(range ? range.length : meta.size));
    if (range) headers.set('Content-Range', `bytes ${range.offset}-${range.offset + range.length - 1}/${meta.size}`);
    if (request.method === 'HEAD') return new Response(null, { headers });
    const object = await env.STORY_MEDIA.get(key, { onlyIf: { etagMatches: meta.etag }, ...(range ? { range } : {}) });
    // A concurrent replacement must not combine old metadata with new bytes.
    if (!object || !('body' in object)) return fallback();
    return new Response(object.body, { status: range ? 206 : 200, headers });
  } catch {
    // Preserve availability; never expose storage errors or credentials.
    return fallback();
  }
}
