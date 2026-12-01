import test from 'node:test';
import assert from 'node:assert/strict';
import {collectBackup, mergeBackup} from '../assets/backup.js';

function storage(values) {
  const map = new Map(Object.entries(values).map(([k,v]) => [k, JSON.stringify(v)]));
  return {get length() { return map.size; }, key: i => [...map.keys()][i], getItem: k => map.get(k) ?? null};
}
test('備份涵蓋多篇進度與探索筆記，合併時保留衝突並可選用備份', () => {
  const source = storage({'family-story-365-progress-v1': {page:1}, 'family-story-365-progress-v1:two': {page:2}, 'family-story-365-challenge:two': {'0-clue':'備份'}, 'family-story-365-favs-v1':['a'], 'other': 'x'});
  const backup = collectBackup(source);
  assert.equal(Object.keys(backup).length, 4);
  const current = storage({'family-story-365-challenge:two': {'0-clue':'本機', '1-clue':'新'}, 'family-story-365-favs-v1':['b']});
  const kept = mergeBackup(current, backup, false);
  assert.deepEqual(kept['family-story-365-challenge:two'], {'0-clue':'本機', '1-clue':'新'});
  assert.deepEqual(kept['family-story-365-favs-v1'], ['b','a']);
  assert.equal(mergeBackup(current, backup, true)['family-story-365-challenge:two']['0-clue'], '備份');
  assert.deepEqual(kept['family-story-365-progress-v1:two'], {page:2});
});
