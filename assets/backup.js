const fixed = new Set(['family-story-365-stars-v1', 'family-story-365-favs-v1', 'family-story-365-notes-v1', 'family-story-365-prefs-v1', 'family-story-365-last-read-v1', 'family-story-365-progress-v1']);
export function backupKey(key) {
  return fixed.has(key) || /^family-story-365-(?:progress-v1|challenge):[a-z0-9-]+$/.test(key);
}
export function collectBackup(storage) {
  const data = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (backupKey(key)) data[key] = JSON.parse(storage.getItem(key));
  }
  return data;
}
export function mergeBackup(storage, data, useBackup) {
  const result = {};
  const object = x => x && typeof x === 'object' && !Array.isArray(x);
  for (const [key, incoming] of Object.entries(data)) {
    if (!backupKey(key)) continue;
    const raw = storage.getItem(key);
    if (raw === null) { result[key] = incoming; continue; }
    const current = JSON.parse(raw);
    if (key === 'family-story-365-favs-v1' && Array.isArray(current) && Array.isArray(incoming)) result[key] = [...new Set([...current, ...incoming])];
    else if (key === 'family-story-365-stars-v1' && object(current) && object(incoming)) {
      result[key] = {...incoming, ...current};
      for (const field of ['completed', 'dates']) result[key][field] = [...new Set([...(Array.isArray(current[field]) ? current[field] : []), ...(Array.isArray(incoming[field]) ? incoming[field] : [])])];
    } else if ((key === 'family-story-365-notes-v1' || key.startsWith('family-story-365-challenge:')) && object(current) && object(incoming)) {
      result[key] = useBackup ? {...current, ...incoming} : {...incoming, ...current};
    } else result[key] = useBackup ? incoming : current;
  }
  return result;
}
