// 共讀紀錄備份：只處理白名單內的本機資料，還原時與本機資料合併，避免直接覆蓋
const STARS_KEY = 'family-story-365-stars-v1';
const FAVS_KEY = 'family-story-365-favs-v1';
const NOTES_KEY = 'family-story-365-notes-v1';
const fixed = new Set([STARS_KEY, FAVS_KEY, NOTES_KEY, 'family-story-365-prefs-v1', 'family-story-365-last-read-v1', 'family-story-365-progress-v1']);
const isObject = x => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
const union = (a, b) => [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])];

export function backupKey(key) {
  return typeof key === 'string' && (fixed.has(key) || /^family-story-365-(?:progress-v1|challenge):[a-z0-9-]+$/.test(key));
}

function parse(raw) {
  try { return JSON.parse(raw); } catch { return undefined; }
}

export function collectBackup(storage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!backupKey(key)) continue;
    const value = parse(storage.getItem(key));
    if (value !== undefined && value !== null) data[key] = value;
  }
  return data;
}

export function mergeBackup(storage, data, useBackup) {
  const result = {};
  if (!isObject(data)) return result;
  for (const [key, incoming] of Object.entries(data)) {
    if (!backupKey(key) || incoming === undefined || incoming === null) continue;
    const raw = storage.getItem(key);
    const current = raw === null ? undefined : parse(raw);
    if (current === undefined || current === null) { result[key] = incoming; continue; }
    if (key === FAVS_KEY && Array.isArray(current) && Array.isArray(incoming)) result[key] = union(current, incoming);
    else if (key === STARS_KEY && isObject(current) && isObject(incoming)) {
      result[key] = {...incoming, ...current};
      for (const field of ['completed', 'dates']) result[key][field] = union(current[field], incoming[field]);
    } else if ((key === NOTES_KEY || key.startsWith('family-story-365-challenge:')) && isObject(current) && isObject(incoming)) {
      result[key] = useBackup ? {...current, ...incoming} : {...incoming, ...current};
    } else result[key] = useBackup ? incoming : current;
  }
  return result;
}
