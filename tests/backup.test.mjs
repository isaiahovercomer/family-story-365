import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {backupKey, collectBackup, mergeBackup} from '../assets/backup.js';

function storage(values, raw = {}) {
  const map = new Map([...Object.entries(values).map(([k, v]) => [k, JSON.stringify(v)]), ...Object.entries(raw)]);
  return {get length() { return map.size; }, key: i => [...map.keys()][i], getItem: k => map.get(k) ?? null};
}

test('備份涵蓋多篇進度與探索筆記，合併時保留衝突並可選用備份', () => {
  const source = storage({'family-story-365-progress-v1': {page: 1}, 'family-story-365-progress-v1:two': {page: 2}, 'family-story-365-challenge:two': {'0-clue': '備份'}, 'family-story-365-favs-v1': ['a'], 'family-story-365-lang': 'en', 'family-story-365-reminder-v1': {enabled: true}, other: 'x'});
  const backup = collectBackup(source);
  assert.deepEqual(Object.keys(backup).sort(), ['family-story-365-challenge:two', 'family-story-365-favs-v1', 'family-story-365-progress-v1', 'family-story-365-progress-v1:two']);
  const current = storage({'family-story-365-challenge:two': {'0-clue': '本機', '1-clue': '新'}, 'family-story-365-favs-v1': ['b']});
  const kept = mergeBackup(current, backup, false);
  assert.deepEqual(kept['family-story-365-challenge:two'], {'0-clue': '本機', '1-clue': '新'});
  assert.deepEqual(kept['family-story-365-favs-v1'], ['b', 'a']);
  assert.equal(mergeBackup(current, backup, true)['family-story-365-challenge:two']['0-clue'], '備份');
  assert.deepEqual(kept['family-story-365-progress-v1:two'], {page: 2});
});

test('還原只接受白名單 key，星星合併不遺失本機紀錄', () => {
  for (const key of ['family-story-365-lang', 'family-story-365-reminder-v1', 'family-story-365-tour-v2-reader', 'family-story-365-offline-stories-v1', 'family-story-365-challenge:../x', 'family-story-365-progress-v1:A', '__proto__', 'other']) assert.equal(backupKey(key), false, key);
  const current = storage({'family-story-365-stars-v1': {completed: ['a'], dates: ['2026-12-01']}});
  const merged = mergeBackup(current, {'family-story-365-stars-v1': {completed: ['b'], dates: ['2026-12-02']}, 'family-story-365-lang': 'en', 'family-story-365-reminder-v1': {enabled: true}}, true);
  assert.deepEqual(Object.keys(merged), ['family-story-365-stars-v1']);
  assert.deepEqual(merged['family-story-365-stars-v1'], {completed: ['a', 'b'], dates: ['2026-12-01', '2026-12-02']});
});

test('損毀的本機資料不會讓匯出或還原中斷', () => {
  const broken = storage({'family-story-365-favs-v1': ['a']}, {'family-story-365-notes-v1': '{bad'});
  assert.deepEqual(collectBackup(broken), {'family-story-365-favs-v1': ['a']});
  assert.deepEqual(mergeBackup(broken, {'family-story-365-notes-v1': {s: {text: '備份'}}}, false), {'family-story-365-notes-v1': {s: {text: '備份'}}});
  assert.deepEqual(mergeBackup(broken, null, true), {});
});

test('首頁還原改用白名單合併並先確認，確認文字有英文翻譯', () => {
  const src = readFileSync(new URL('../assets/catalog.js', import.meta.url), 'utf8');
  assert.match(src, /from '\.\/backup\.js'/);
  assert.match(src, /collectBackup\(localStorage\)/);
  assert.match(src, /window\.confirm\(t\(/);
  assert.doesNotMatch(src, /k\.startsWith\('family-story-365-'\)/);
  const en = JSON.parse(readFileSync(new URL('../assets/i18n-en.json', import.meta.url), 'utf8')).exact;
  for (const m of src.matchAll(/(?:t|renderPassport)\('([^']*(?:備份|還原|讀取)[^']*)'/g)) assert.ok(en[m[1]], m[1]);
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.match(sw, /'\.\/assets\/backup\.js'/);
});

test('親子小記存檔失敗時提示，並有英文翻譯', () => {
  const src = readFileSync(new URL('../assets/book-experience.js', import.meta.url), 'utf8');
  assert.match(src, /return true;\n  \} catch \{ return false; \}/);
  assert.match(src, /const saved = saveNote\(e\.target\.value\);[\s\S]{0,200}!saved \? '無法保存親子小記，離開前請先複製內容。'/);
  const en = JSON.parse(readFileSync(new URL('../assets/i18n-en.json', import.meta.url), 'utf8')).exact;
  assert.ok(en['無法保存親子小記，離開前請先複製內容。']);
});
