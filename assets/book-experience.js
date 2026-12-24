import {ready, isEn, isHans, toHans, hansDeep, t, applyStoryEn, pickEnglishVoice, fetchOptionalJson, enSourceId, enCategory} from './i18n.js';
import {faithLines, FaithVoice} from './faith-reading.js';
import {viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel} from './viewing-display.js';
import {swrFetch} from './swr-cache.js';
import {detectStopMotion, stopMotionSectionHtml, stopMotionHeroButtonHtml, createStopMotionPlayer, scrollToStopMotion, hasStaticStoryVideo, settleWithin} from './stop-motion.js';
await ready;
const root = document.querySelector('#exp-root') || document.querySelector('#main');
// Set once detection finds stop-motion.mp4 (or the story.json override) for this story.
let stopMotion = null;
const stopMotionPlayer = typeof createStopMotionPlayer === 'function' ? createStopMotionPlayer(root, {onPlay: () => stopAudio()}) : null;
const pauseStopMotion = () => stopMotionPlayer?.pause();
// The theatre's static #chapter-video; off when a stop-motion film replaces it (one video per page).
const showsStaticVideo = () => hasStaticStoryVideo(data, {en: typeof isEn === 'function' && isEn(), stopMotion});
// How long the first render waits for the stop-motion probe before falling back to the original layout.
const STOP_MOTION_WAIT_MS = 2500;
const slug = new URLSearchParams(location.search).get('s') || 'ice-cream-money';
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
  root.innerHTML = '<section class="library-header"><h1>故事網址無效</h1><p><a href="./index.html">回故事書架</a></p></section>';
  throw new Error('Invalid slug');
}
const basePath = `./stories/${slug}/`;
const storageKey = slug === 'ice-cream-money' ? 'family-story-365-progress-v1' : `family-story-365-progress-v1:${slug}`;

const unitMap = {
  性格: {en: 'Character', group: 1},
  真: {en: 'Genuine', group: 1}, 準: {en: 'Exact', group: 1}, 緊: {en: 'Strict', group: 1},
  勤: {en: 'Diligent', group: 2}, 大: {en: 'Broad', group: 2}, 細: {en: 'Fine', group: 2},
  穩: {en: 'Stable', group: 3}, 忍: {en: 'Patient', group: 3}, 深: {en: 'Deep', group: 3},
  純: {en: 'Pure', group: 4}, 正: {en: 'Just', group: 4}, 靜: {en: 'Calm', group: 4},
  專: {en: 'Single', group: 5}, 公: {en: 'Corporate', group: 5}, 敞: {en: 'Open', group: 5},
  親: {en: 'Affectionate', group: 6}, 熱: {en: 'Ardent', group: 6}, 就: {en: 'Accommodating', group: 6},
  剛: {en: 'Strong', group: 7}, 柔: {en: 'Pliant', group: 7}, 順: {en: 'Submissive', group: 7},
  苦: {en: 'Suffering', group: 8}, 低: {en: 'Lowly', group: 8}, 貧: {en: 'Poor', group: 8},
  恆: {en: 'Steadfast', group: 9}, 難: {en: 'Enduring', group: 9}, 壓: {en: 'Bearing', group: 9},
  明: {en: 'Clear', group: 10}, 厚: {en: 'Magnanimous', group: 10}, 重: {en: 'Grave', group: 10}
};

if (typeof isHans === 'function' && isHans()) {
  for (const [key, value] of Object.entries(unitMap)) unitMap[toHans(key)] = value;
}

const STARS_KEY = 'family-story-365-stars-v1';
const PREFS_KEY = 'family-story-365-prefs-v1';
const FAVS_KEY = 'family-story-365-favs-v1';
const LAST_READ_KEY = 'family-story-365-last-read-v1';
const NOTES_KEY = 'family-story-365-notes-v1';
const OFFLINE_CACHE = 'family-story-365-offline-stories-v1';

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
    return {
      fontScale: [0.9, 1, 1.15, 1.3].includes(Number(p.fontScale)) ? Number(p.fontScale) : 1,
      rate: SPEED_RATES.includes(Number(p.rate)) ? Number(p.rate) : 1,
      theme: ['day', 'warm', 'night'].includes(p.theme) ? p.theme : 'day',
      showRuby: typeof p.showRuby === 'boolean' ? p.showRuby : true
    };
  } catch { return {fontScale: 1, rate: 1, theme: 'day', showRuby: true}; }
}
function savePrefs(prefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* ignore */ }
  document.documentElement.style.setProperty('--book-font-scale', String(prefs.fontScale));
  if (document.documentElement?.dataset) document.documentElement.dataset.readTheme = prefs.theme;
}
function loadFavs() {
  try { const a = JSON.parse(localStorage.getItem(FAVS_KEY) || '[]'); return Array.isArray(a) ? a : []; }
  catch { return []; }
}
function isStoryFav() { return loadFavs().includes(slug); }
function toggleStoryFav() {
  const favs = loadFavs();
  const idx = favs.indexOf(slug);
  if (idx >= 0) favs.splice(idx, 1); else favs.push(slug);
  try { localStorage.setItem(FAVS_KEY, JSON.stringify(favs)); } catch { /* ignore */ }
}
function loadStars() {
  try {
    const s = JSON.parse(localStorage.getItem(STARS_KEY) || '{}');
    return {completed: Array.isArray(s.completed) ? s.completed : [], dates: Array.isArray(s.dates) ? s.dates : []};
  } catch { return {completed: [], dates: []}; }
}
function markStoryComplete() {
  const s = loadStars();
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  if (!s.completed.includes(slug)) s.completed.push(slug);
  if (!s.dates.includes(today)) s.dates.push(today);
  try { localStorage.setItem(STARS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
function isStoryCompleted() {
  return loadStars().completed.includes(slug);
}
let prefs = loadPrefs();
savePrefs(prefs);

const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
// English mode: story data titles such as "Scene 3" / "Panel 3" repeat the numbered label, so show it once.
const genericTitleEn = title => typeof isEn === 'function' && isEn() && /^(?:Scene|Panel)\s+\d+$/i.test(String(title || '').trim());
const titleSuffix = title => genericTitleEn(title) ? '' : `・${esc(title)}`;
function enEyebrow() {
  const sid = enSourceId(data.story.sourceId);
  const first = sid.replace(/\s+\d+$/, '').toLowerCase();
  let cat = enCategory(data.story.category);
  const low = cat.toLowerCase();
  if (low === first) cat = '';
  else if (low.startsWith(first + ': ') || low.startsWith(first + ' · ')) cat = cat.slice(first.length + 2).replace(/^[·\s]+/, '');
  return cat ? `${sid} · ${cat}` : sid;
}
function annotate(text, zhuyin) {
  if (typeof isEn === 'function' && isEn()) return esc(text);
  const sounds = zhuyin.trim().split(/\s+/);
  let i = 0;
  return [...text].map(ch => {
    const s = /\p{Script=Han}/u.test(ch) ? (sounds[i++] || '') : '';
    return s ? `<ruby>${esc(ch)}<rp>（</rp><rt>${esc(s)}</rt><rp>）</rp></ruby>` : esc(ch);
  }).join('');
}


function viewingToolbar(label, withSpeed = false) {
  return typeof viewingToolbarHtml === 'function' ? viewingToolbarHtml(label, withSpeed ? prefs.rate : null) : '';
}

const comicLayouts = [
  {span: 'span-7', zoom: 'wide'},
  {span: 'span-5', zoom: 'left'},
  {span: 'span-6', zoom: 'close', thought: true},
  {span: 'span-6', zoom: 'wide'},
  {span: 'span-5', zoom: 'right'},
  {span: 'span-7', zoom: 'wide'}
];

let data, manifest, catalogList = [], activeMode = 'toddler', pageIdx = 0, showRuby = (typeof isEn === 'function' && isEn()) ? false : prefs.showRuby;
let theatreAutoPause = true, activeClip = 0, currentAudio = null, pausedPromptText = '', stagePlaying = false;
let autoReading = false;
let comicView = 'auto';
function comicSingleView() {
  return comicView === 'single' || (comicView === 'auto' && Boolean(window.matchMedia?.('(max-width: 640px)').matches));
}
let unitChar = '真', unitEn = 'Genuine';
let sleepEndAt = 0, sleepMinutes = 0, sleepTickId = null;
let offlineSaved = false, offlineBusy = false, offlineStatus = '', shareStatus = '';
let hasStoryEn = false, storyAudioEn = false, hasManifestEn = false;

function loadNote() {
  try {
    const all = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}');
    return all[slug] || {text: '', updatedAt: ''};
  } catch { return {text: '', updatedAt: ''}; }
}
function saveNote(text) {
  try {
    const all = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}');
    if (text.trim()) all[slug] = {text, updatedAt: new Date().toLocaleDateString(typeof isEn === 'function' && isEn() ? 'en-US' : 'zh-TW')};
    else delete all[slug];
    localStorage.setItem(NOTES_KEY, JSON.stringify(all));
    return true;
  } catch { return false; }
}

function updateMediaSession(subtitle = '') {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !data) return;
  try {
    const entry = catalogList.find(c => c.slug === slug);
    const coverSrc = entry?.cover ? new URL(`./stories/${slug}/${entry.cover}`, location.href).href : new URL('./assets/icon-512.png', location.href).href;
    const en = typeof isEn === 'function' && isEn();
    navigator.mediaSession.metadata = new MediaMetadata({
      title: subtitle ? (en ? `${data.story.title} (${subtitle})` : `${data.story.title}（${subtitle}）`) : data.story.title,
      artist: en ? `Family Time 365 · ${unitEn}` : `家庭時光365 · ${unitChar} ${unitEn}`,
      album: en ? (enSourceId(data.story.sourceId) || 'Character Stories') : (data.story.sourceId || '品格故事'),
      artwork: [{src: coverSrc, sizes: '512x512', type: coverSrc.endsWith('.jpg') ? 'image/jpeg' : 'image/png'}]
    });
    navigator.mediaSession.setActionHandler('play', () => { currentAudio?.play?.().catch?.(() => {}); });
    navigator.mediaSession.setActionHandler('pause', () => {
      pauseStopMotion();
      if (currentAudio?.isSpeech) { stopAudio(); render(); }
      else currentAudio?.pause?.();
    });
    navigator.mediaSession.setActionHandler('stop', () => { stopAudio(); render(); });
    navigator.mediaSession.setActionHandler('previoustrack', () => {
      if ((activeMode === 'toddler' || activeMode === 'reader') && pageIdx > 0) { pageIdx--; render('prev'); }
      else if (activeMode === 'theatre' && activeClip > 0) { activeClip--; render(); }
    });
    navigator.mediaSession.setActionHandler('nexttrack', () => {
      if (activeMode === 'toddler' || activeMode === 'reader') {
        const total = data.versions[activeMode].pages.length + 1;
        if (pageIdx < total - 1) { pageIdx++; render('next'); }
      } else if (activeMode === 'theatre') {
        const segs = getTheatreSegments();
        if (activeClip < segs.length - 1) { activeClip++; render(); }
      }
    });
  } catch { /* ignore unsupported MediaMetadata */ }
}

function updateSleepBadge() {
  const badge = document.getElementById('sleep-countdown');
  if (!sleepEndAt) { if (badge) badge.textContent = ''; return; }
  const leftMs = sleepEndAt - Date.now();
  if (leftMs <= 0) {
    clearSleepTimer();
    stopAudio();
    pauseStopMotion();
    const v = root.querySelector('#chapter-video');
    if (v && !v.paused) v.pause();
    const ann = document.getElementById('announcement');
    if (ann) ann.textContent = '睡前定時已到，已自動停止播放，祝晚安。';
    render();
    return;
  }
  const totalSec = Math.ceil(leftMs / 1000);
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  if (badge) badge.textContent = `🌙 剩 ${mm}:${ss}`;
}
function clearSleepTimer() {
  sleepEndAt = 0; sleepMinutes = 0;
  if (sleepTickId) { clearInterval(sleepTickId); sleepTickId = null; }
}
function setSleepTimer(mins) {
  clearSleepTimer();
  if (!mins) return;
  sleepMinutes = mins;
  sleepEndAt = Date.now() + mins * 60 * 1000;
  sleepTickId = setInterval(updateSleepBadge, 1000);
}

function collectStoryOfflineUrls() {
  const en = typeof isEn === 'function' && isEn();
  const urls = new Set([`${basePath}story.json`, `${basePath}narration-assets.json`]);
  if (en) {
    if (hasStoryEn) urls.add(`${basePath}story.en.json`);
    if (hasManifestEn) urls.add(`${basePath}narration-assets.en.json`);
    if (storyAudioEn && data?.audio) {
      for (const list of Object.values(data.audio)) {
        if (Array.isArray(list)) list.forEach(f => { if (f) urls.add(basePath + String(f).replace(/\.mp3$/i, '.en.mp3')); });
      }
    }
    for (const scene of data?.scenes || []) {
      for (const match of String(scene).matchAll(/src=["']([^"']+)["']/g)) urls.add(match[1]);
    }
    return [...urls];
  }
  if (data?.audio) {
    for (const list of Object.values(data.audio)) {
      if (Array.isArray(list)) list.forEach(f => { if (f) urls.add(basePath + f); });
    }
  }
  for (const scene of data?.scenes || []) {
    for (const match of String(scene).matchAll(/src=["']([^"']+)["']/g)) urls.add(match[1]);
  }
  if (showsStaticVideo()) {
    for (const key of ['video', 'poster', 'subtitles']) {
      if (data.media[key]) urls.add(basePath + data.media[key]);
    }
  }
  if (stopMotion) {
    urls.add(stopMotion.videoUrl);
    if (stopMotion.posterUrl) urls.add(stopMotion.posterUrl);
  }
  return [...urls];
}
async function checkOfflineStatus() {
  offlineSaved = false;
  if (typeof caches === 'undefined') return;
  try {
    const cache = await caches.open(OFFLINE_CACHE);
    const hits = await Promise.all(collectStoryOfflineUrls().map(url => cache.match(url)));
    offlineSaved = hits.length > 0 && hits.every(Boolean);
  } catch { offlineSaved = false; }
}
async function saveStoryOffline() {
  if (typeof caches === 'undefined' || offlineBusy) return;
  offlineBusy = true; offlineStatus = ''; render();
  try {
    const cache = await caches.open(OFFLINE_CACHE);
    const urls = collectStoryOfflineUrls();
    let failed = 0;
    // Limit concurrent downloads; retry only missing files after an interrupted save.
    for (let i = 0; i < urls.length; i += 4) {
      const results = await Promise.allSettled(urls.slice(i, i + 4).map(async url => {
        if (!await cache.match(url)) await cache.add(url);
      }));
      failed += results.filter(result => result.status === 'rejected').length;
    }
    await checkOfflineStatus();
    if (!offlineSaved) offlineStatus = failed
      ? `⚠️ ${failed} 個檔案未保存，點此重試`
      : '⚠️ 保存不完整，點此重試';
  } catch {
    offlineSaved = false;
    offlineStatus = '⚠️ 保存失敗，請確認網路與裝置空間後重試';
  } finally {
    offlineBusy = false; render();
  }
}
async function shareCurrentStory() {
  const page = activeMode === 'theatre' ? activeClip : pageIdx;
  const shareUrl = `${location.origin}${location.pathname}?s=${encodeURIComponent(slug)}#story/${activeMode}/${page}`;
  const en = typeof isEn === 'function' && isEn();
  const shareTitle = en ? `${data.story.title} | Family Time 365` : `${data.story.title}｜家庭時光365`;
  const shareText = en
    ? `Read "${data.story.title}" (${unitEn}) together: ${data.story.description}`
    : `一起來讀《${data.story.title}》（${unitChar} ${unitEn}）：${data.story.description}`;
  try {
    if (navigator.share) {
      await navigator.share({title: shareTitle, text: shareText, url: shareUrl});
      shareStatus = '已開啟分享！';
    } else if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      shareStatus = '✅ 已複製連結！';
    } else {
      shareStatus = '請複製網址列分享';
    }
  } catch { shareStatus = ''; }
  render();
  if (shareStatus) setTimeout(() => { shareStatus = ''; const el = root.querySelector('#share-story-btn'); if (el) el.textContent = '🔗 分享這篇'; }, 2400);
}

function saveProgress() {
  try {
    const p = activeMode === 'theatre' ? activeClip : pageIdx;
    localStorage.setItem(storageKey, JSON.stringify({mode: activeMode, page: p}));
    localStorage.setItem(LAST_READ_KEY, JSON.stringify({slug, mode: activeMode, page: p, at: Date.now()}));
  } catch { /* ignore */ }
}

function loadInitialRoute() {
  const m = location.hash.match(/^#story\/(toddler|theatre|comic|reader)(?:\/(\d+))?/);
  if (m) {
    activeMode = m[1];
    const num = Number(m[2] || 0);
    if (activeMode === 'theatre') activeClip = num;
    else pageIdx = num;
    return;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && ['toddler', 'theatre', 'comic', 'reader'].includes(saved.mode)) {
      activeMode = saved.mode;
      if (activeMode === 'theatre') activeClip = Number(saved.page) || 0;
      else pageIdx = Number(saved.page) || 0;
    }
  } catch { /* ignore */ }
}

let audioError = '';
let retryNarration = null;
function syncNarrationUI() {
  const status = root.querySelector('#narration-status');
  if (status) status.textContent = audioError || (currentAudio ? '正在朗讀，隨時可以停止。' : '');
  const retry = root.querySelector('#narration-retry');
  if (retry) retry.hidden = !audioError || !retryNarration;
  const stop = root.querySelector('#narration-stop');
  if (stop) stop.hidden = !currentAudio;
  const read = root.querySelector('#btn-read');
  if (read) read.textContent = currentAudio ? '⏹ 停止朗讀' : '🔊 朗讀這頁';
  if (!autoReading) {
    const flip = root.querySelector('#btn-autoread');
    const comic = root.querySelector('#comic-autoread-btn');
    if (flip) flip.textContent = '▶ 自動連讀整篇';
    if (comic) comic.textContent = '▶ 自動連讀全篇';
  }
  if (!currentAudio) {
    root.querySelectorAll('.c-panel.speaking').forEach(el => el.classList.remove('speaking'));
    root.querySelector('.audio-stage')?.classList.remove('playing');
    const stage = root.querySelector('#stage-play-btn');
    if (stage) stage.textContent = '▶ 播放這一幕';
  }
}
function stopAudio(keepAuto = false) {
  faithVoice.stop();
  stagePlaying = false;
  if (!keepAuto) autoReading = false;
  if (currentAudio) {
    const audio = currentAudio;
    currentAudio = null;
    audio.onended = null; audio.onerror = null; audio.ontimeupdate = null;
    audio.pause();
  }
  audioError = ''; retryNarration = null;
  syncNarrationUI();
}
function toEnAudioFile(file) {
  return String(file || '').replace(/\.mp3$/i, '.en.mp3');
}
function getTextForAudioFile(file) {
  if (typeof data !== 'undefined' && data?.audio && data?.versions && data?.passages) {
    for (const [m, list] of Object.entries(data.audio)) {
      const idx = Array.isArray(list) ? list.indexOf(file) : -1;
      if (idx !== -1) {
        const p = data.versions[m]?.pages?.[idx];
        if (p?.passages) {
          return p.passages.map(id => data.passages[id]?.text || '').filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
        }
      }
    }
    const curIdx = activeMode === 'theatre' ? activeClip : pageIdx;
    const fallbackPage = data.versions[activeMode]?.pages?.[curIdx];
    if (fallbackPage?.passages) {
      return fallbackPage.passages.map(id => data.passages[id]?.text || '').filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    }
  }
  return '';
}
function createSpeechAudio(text, rate = 1) {
  const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
  let cancelled = false;
  let timer = null;
  let utterance = null;
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const estDuration = Math.max(2, words / (2.4 * (rate || 1)));
  return {
    isSpeech: true,
    playbackRate: rate || 1,
    paused: false,
    currentTime: 0,
    duration: estDuration,
    onended: null,
    onerror: null,
    ontimeupdate: null,
    pause() {
      cancelled = true;
      this.paused = true;
      if (timer) { clearInterval(timer); timer = null; }
      if (utterance) { utterance.onend = null; utterance.onerror = null; utterance = null; }
      try { synth?.cancel?.(); } catch { /* ignore */ }
    },
    play() {
      const trimmed = String(text || '').trim();
      if (!synth || typeof synth.speak !== 'function' || typeof SpeechSynthesisUtterance === 'undefined' || !trimmed) {
        return Promise.reject(new Error('SpeechSynthesis unavailable'));
      }
      cancelled = false;
      this.paused = false;
      this.currentTime = 0;
      const voices = synth.getVoices?.() || [];
      const voice = typeof pickEnglishVoice === 'function' ? pickEnglishVoice(voices) : null;
      try { synth.cancel?.(); } catch { /* ignore */ }
      if (synth.paused) { try { synth.resume?.(); } catch { /* ignore */ } }
      const u = new SpeechSynthesisUtterance(trimmed);
      if (voice) u.voice = voice;
      u.lang = voice?.lang || 'en-US';
      u.rate = this.playbackRate || 1;
      utterance = u;
      const startedAt = Date.now();
      timer = setInterval(() => {
        if (cancelled) { clearInterval(timer); timer = null; return; }
        this.currentTime = Math.min(this.duration * 0.95, (Date.now() - startedAt) / 1000);
        this.ontimeupdate?.();
      }, 200);
      u.onend = () => {
        if (cancelled) return;
        if (timer) { clearInterval(timer); timer = null; }
        this.currentTime = this.duration;
        this.ontimeupdate?.();
        this.onended?.();
      };
      u.onerror = ev => {
        if (cancelled) return;
        if (ev?.error === 'canceled' || ev?.error === 'interrupted') return;
        if (timer) { clearInterval(timer); timer = null; }
        this.onerror?.(ev);
      };
      Promise.resolve().then(() => {
        if (cancelled || utterance !== u) return;
        try { synth.speak(u); }
        catch (err) { u.onerror?.(err); }
      });
      return Promise.resolve();
    }
  };
}
// Narration speed for recorded audio: keep the voice pitch (no "slow and deep" effect) and survive reloads of the element.
function applyAudioRate(audio, rate = prefs.rate) {
  audio.defaultPlaybackRate = rate;
  audio.playbackRate = rate;
  audio.preservesPitch = true;
  audio.mozPreservesPitch = true;
  audio.webkitPreservesPitch = true;
}
function applyLiveRate() {
  if (currentAudio) { if (currentAudio.isSpeech) currentAudio.playbackRate = prefs.rate; else applyAudioRate(currentAudio); }
  const v = root.querySelector('#chapter-video');
  if (v) v.playbackRate = prefs.rate;
  const en = typeof isEn === 'function' && isEn();
  root.querySelectorAll('[data-rate],[data-speed]').forEach(b => {
    const on = Number(b.dataset.rate ?? b.dataset.speed) === prefs.rate;
    b.classList.toggle('active', on);
    if (b.dataset.speed !== undefined) b.setAttribute('aria-pressed', String(on));
  });
}
function playAudio(file, onEnd, subtitle = '', keepAuto = false) {
  if (typeof stopMotionPlayer !== 'undefined') stopMotionPlayer?.pause();
  if (typeof isEn === 'function' && isEn()) {
    stopAudio(keepAuto);
    const speechText = getTextForAudioFile(file);
    const startSpeechFallback = (inheritedTimeUpdate = null) => {
      const speech = createSpeechAudio(speechText, prefs.rate);
      if (inheritedTimeUpdate) speech.ontimeupdate = inheritedTimeUpdate;
      currentAudio = speech;
      updateMediaSession(subtitle);
      const failSpeech = () => {
        if (currentAudio !== speech) return;
        stopAudio();
        audioError = '朗讀暫時無法播放，請確認網路或離線保存是否完整，再點重試。';
        retryNarration = () => playAudio(file, null, subtitle);
        syncNarrationUI();
      };
      speech.onerror = failSpeech;
      speech.onended = () => {
        if (currentAudio !== speech) return;
        currentAudio = null;
        speech.onended = null; speech.onerror = null; speech.ontimeupdate = null;
        syncNarrationUI();
        onEnd?.();
      };
      syncNarrationUI();
      speech.play().catch(failSpeech);
    };

    if (typeof storyAudioEn !== 'undefined' && storyAudioEn) {
      const audio = new Audio(basePath + toEnAudioFile(file));
      currentAudio = audio;
      applyAudioRate(audio);
      updateMediaSession(subtitle);
      const failOrFallback = () => {
        if (currentAudio !== audio) return;
        const savedTimeUpdate = audio.ontimeupdate;
        currentAudio = null;
        audio.onended = null; audio.onerror = null; audio.ontimeupdate = null;
        audio.pause();
        if (speechText) {
          startSpeechFallback(savedTimeUpdate);
          return;
        }
        stopAudio();
        audioError = '朗讀暫時無法播放，請確認網路或離線保存是否完整，再點重試。';
        retryNarration = () => playAudio(file, null, subtitle);
        syncNarrationUI();
      };
      audio.onerror = failOrFallback;
      audio.onended = () => {
        if (currentAudio !== audio) return;
        currentAudio = null;
        audio.onended = null; audio.onerror = null; audio.ontimeupdate = null;
        syncNarrationUI();
        onEnd?.();
      };
      syncNarrationUI();
      audio.play().catch(failOrFallback);
      return;
    }

    startSpeechFallback();
    return;
  }

  stopAudio(keepAuto);
  const audio = new Audio(basePath + file);
  currentAudio = audio;
  applyAudioRate(audio);
  updateMediaSession(subtitle);
  const fail = () => {
    if (currentAudio !== audio) return;
    stopAudio();
    audioError = '朗讀暫時無法播放，請確認網路或離線保存是否完整，再點重試。';
    // Retry only this passage; never skip a failed passage or restart auto-reading silently.
    retryNarration = () => playAudio(file, null, subtitle);
    syncNarrationUI();
  };
  audio.onerror = fail;
  audio.onended = () => {
    if (currentAudio !== audio) return;
    currentAudio = null;
    audio.onended = null; audio.onerror = null; audio.ontimeupdate = null;
    syncNarrationUI();
    onEnd?.();
  };
  syncNarrationUI();
  audio.play().catch(fail);
}

function getTheatreSegments() {
  const tPages = data.versions.theatre.pages;
  const manifestTheatre = (manifest?.pages || []).filter(p => p.mode === 'theatre');
  let offset = 0;
  return tPages.map((tp, idx) => {
    const mp = manifestTheatre[idx];
    const seconds = mp?.seconds || 7;
    const start = Number(offset.toFixed(3));
    const end = Number((offset + seconds).toFixed(3));
    offset = end;
    return {
      idx, start, end, seconds, scene: tp.scene,
      title: tp.title || `第 ${idx + 1} 幕`,
      audio: data.audio.theatre[idx],
      lines: tp.passages.map(id => data.passages[id].text)
    };
  });
}

function promptForClip(idx, total) {
  const specific = data.learning?.theatre?.prompts?.[idx];
  if (specific) return specific;
  if (idx === total - 1) return data.discussion?.question || '讀完這個故事，你最有感覺的是哪一幕？';
  if (idx === 0) return '看看這一幕發生了甚麼事？你猜接下來會怎麼發展？';
  if (idx === Math.floor(total / 2)) return '停下來想一想：如果換作是你，這時候會怎麼選擇呢？';
  return '和孩子一起複述剛才聽見的一句話，再進入下一幕吧！';
}

let readerTextOnly = false;
let autoFaith = true;
const faithVoice = new FaithVoice(window.speechSynthesis,
  text => new SpeechSynthesisUtterance(text),
  text => { const el = root.querySelector('#faith-status'); if (el) el.textContent = text; });
function playFaith(part = 'all') {
  stopAudio();
  root.querySelector('#chapter-video')?.pause();
  if (typeof stopMotionPlayer !== 'undefined') stopMotionPlayer?.pause();
  faithVoice.play(faithLines(data.story, part), () => prefs.rate);
}
function finishStory() {
  const card = root.querySelector('#faith-ending');
  card?.scrollIntoView({block: 'start', behavior: 'auto'});
  card?.focus({preventScroll: true});
  if (autoFaith) playFaith();
}
function renderFaithEnding() {
  const hints = {
    toddler: '抱著孩子，家長帶讀一句經文，再慢慢陪他說禱告。不必要求孩子背完。',
    theatre: '故事演完了，先一起讀經，再把剛才的感受帶進禱告。',
    comic: '讀完漫畫，找一找經文和故事的關聯，再用自己的話禱告。',
    reader: '用故事中的線索想想經文的意思，再把一個真實的需要帶進禱告。'
  };
  return `<section id="faith-ending" class="faith-ending" data-viewing-host data-viewing-label="讀經與禱告" tabindex="-1" aria-labelledby="faith-heading">
    ${(typeof viewingToolbar === 'function' ? viewingToolbar('讀經與禱告', true) : '')}
    <p class="eyebrow">每個故事的最後一站</p><h2 id="faith-heading">讀經，讓故事進到生活；禱告，把心向主敞開</h2>
    <p>${hints[activeMode]}</p>
    <div class="faith-actions"><button type="button" class="btn-main" data-faith="all">🔊 連讀經文與禱告</button>
      <button type="button" class="btn-soft" id="faith-stop">停止朗讀</button></div>
    <p id="faith-status" role="status" aria-live="polite"></p>
    <p class="faith-voice-note">經文與禱告使用裝置本機中文語音，優先台灣聲音；音色可能與故事旁白不同。影片在網頁播放完會接到這裏，下載的影片檔尚未加入此段。</p>
    <div class="faith-columns">
      ${data.story.verse ? `<section><h3>1 · 一起讀經</h3><blockquote>${esc(data.story.verse)}</blockquote><p>${esc(data.story.verseRef || '')}</p><button type="button" class="btn-soft" data-faith="verse">朗讀經文</button></section>` : '<p>本篇尚無經文，請家長陪同選讀。</p>'}
      ${data.story.prayer ? `<section><h3>2 · 一起禱告</h3><p>${esc(data.story.prayer)}</p><button type="button" class="btn-soft" data-faith="prayer">朗讀禱告</button></section>` : '<p>用自己的話向主禱告。</p>'}
    </div><p><strong>3 · 帶進今天：</strong>${esc(data.discussion?.activity || '想一件今天可以實行的小事，和家人分享。')}</p>
  </section>`;
}
function renderReaderChallenge() {
  const page = data.versions.reader.pages[pageIdx];
  if (!page) return '';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(`family-story-365-challenge:${slug}`) || '{}'); } catch {}
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) saved = {};
  const tasks = [
    ['clue', '找線索', '挑出本頁一句話，說說它讓你看見人物怎樣的想法或選擇。'],
    ['reason', '說理由', data.discussion?.question || '你認同人物的選擇嗎？請用故事中的線索說明。'],
    ['perspective', '換個角度', '如果你是另一位人物，你會有甚麼不同的感受？哪些是原文說的，哪些是你的推測？'],
    ['action', '今日行動', '連結下方經文，寫下一件今天能做的小事，以及你想向主說的一句禱告。']
  ];
  return `<section class="reader-challenge" data-viewing-host data-viewing-label="閱讀探索筆記" aria-labelledby="challenge-title">${(typeof viewingToolbar === 'function' ? viewingToolbar('閱讀探索筆記') : '')}<p class="eyebrow">10–12 歲 · 閱讀探索筆記</p>
    <h3 id="challenge-title">讀懂，還要想得更深</h3><p>每頁選一題即可。沒有標準答案；說出理由，比答得快更重要。</p>
    ${tasks.map(([key, title, question], i) => {
      const id = `${pageIdx}-${key}`;
      return `<details ${i === 0 ? 'open' : ''}><summary>${i + 1} · ${title}</summary><label for="challenge-${key}">${esc(question)}</label>
        <textarea id="challenge-${key}" data-challenge="${id}" rows="3" maxlength="3000" placeholder="寫下我的線索與想法…">${esc(saved[id] || '')}</textarea></details>`;
    }).join('')}
    <p id="challenge-status" role="status">筆記只保存在這台裝置；不評分，也不公開。這些問題是延伸活動，不是故事原文。</p></section>`;
}

// The theatre's stop-motion film has no per-scene pause, so an intro that points at that toggle is reworded.
function learningIntro(mode, intro) {
  return mode === 'theatre' && stopMotion && /逐幕停頓/.test(intro || '')
    ? '看完定格動畫後，每次挑一個問題，讓孩子用自己的話說；不必急著給答案。' : intro;
}
function renderLearningCard(mode) {
  const guide = data.learning?.[mode];
  if (!guide) return '';
  return `<section class="learning-card" data-viewing-host data-viewing-label="${esc(guide.title)}" aria-label="${esc(guide.title)}">
    ${(typeof viewingToolbar === 'function' ? viewingToolbar(guide.title) : '')}
    <h3>${esc(guide.title)}</h3><p>${esc(learningIntro(mode, guide.intro))}</p>
    <p><strong>${mode === 'toddler' ? '一起看看' : '想一想'}：</strong>${esc(guide.question)}</p>
    <details><summary>需要時，看看提示</summary><p>${esc(guide.hint)}</p></details>
    <p><strong>試一試：</strong>${esc(guide.activity)}</p>
    <small>這些是延伸共讀提示，不是故事原文，也不會加入原有朗讀。</small>
  </section>`;
}

function renderNotesCard() {
  const note = loadNote();
  return `<section class="notes-card" aria-label="親子共讀小記">
    <div class="notes-head">
      <strong>✍️ 親子共讀小記（記下孩子今天的金句或禱告）</strong>
      <small id="note-saved-hint">${note.updatedAt ? `上次記錄：${esc(note.updatedAt)}` : '自動存於本機，並隨備份檔匯出'}</small>
    </div>
    <textarea id="story-note-input" rows="2" placeholder="例如：今天睡前聽完這篇，孩子說他以後也要誠實承認錯誤…">${esc(note.text)}</textarea>
  </section>`;
}

function renderStoryNav() {
  if (!catalogList.length) return '';
  const sorted = [...catalogList].sort((a, b) => a.order - b.order);
  const pos = sorted.findIndex(e => e.slug === slug);
  if (pos === -1) return '';
  const prev = pos > 0 ? sorted[pos - 1] : null;
  const next = pos < sorted.length - 1 ? sorted[pos + 1] : null;
  return `<nav class="story-pager" aria-label="切換前後故事">
    ${prev ? `<a class="btn-soft" href="./story.html?s=${encodeURIComponent(prev.slug)}">← 上一篇：${esc(prev.title)}</a>` : '<span></span>'}
    <a class="btn-soft" href="./index.html">回到故事書架</a>
    ${next ? `<a class="btn-soft" href="./story.html?s=${encodeURIComponent(next.slug)}">下一篇：${esc(next.title)} →</a>` : '<span></span>'}
  </nav>`;
}

function renderFlipbook(mode, turnDir = '') {
  const version = data.versions[mode];
  const isReader = mode === 'reader';
  const totalPages = version.pages.length + 1; // 最後一頁均為「經文・禱告・親子對話」翻頁卡
  const safeIdx = Math.max(0, Math.min(pageIdx, totalPages - 1));
  pageIdx = safeIdx;
  const isReflection = safeIdx === version.pages.length;
  const page = isReflection ? null : version.pages[safeIdx];
  const audioFile = isReflection ? null : data.audio[mode][safeIdx];

  const en = typeof isEn === 'function' && isEn();
  const leftContent = isReflection
    ? `<div class="unit-medallion" style="margin-bottom:16px"><span class="unit-char"${en ? ' data-no-i18n' : ''}>${esc(unitChar)}</span><span class="unit-en">${esc(unitEn)}</span></div>
       <h3 style="margin:0 0 8px;color:var(--green);font-family:var(--font-display)">讀完故事，一起聊聊</h3>
       <p style="margin:0;text-align:center;color:#4f635b;max-width:300px;font-size:14px">${esc(en ? enSourceId(data.story.sourceId) : data.story.sourceId)} · ${esc(data.story.verseRef || (en ? 'Family Character Time' : '親子品格時光'))}</p>`
    : `${heroScene(data.scenes[page.scene])}<span class="spread-page-num">第 ${safeIdx + 1} / ${totalPages} 頁（點擊、方向鍵或左右滑動翻頁）</span>`;

  const rightBody = isReflection
    ? `<div class="ref-card"><h3>故事讀完了，接著讀經與禱告</h3><p>${esc(data.discussion.question)}</p><button class="btn-main" type="button" data-jump-faith>前往讀經與禱告 ↓</button></div>`
    : `<div class="spread-text ${showRuby ? '' : 'hide-ruby'}">
         ${page.passages.map(id => {
           const p = data.passages[id];
           return `<p>${isReader ? annotate(p.text, p.zhuyin) : esc(p.text)}</p>`;
         }).join('')}
       </div>`;

  return `
    <section class="flipbook-stage" data-viewing-host data-viewing-primary data-viewing-label="${esc(version.label)}翻書" aria-label="${esc(version.label)}單頁翻書">
      ${(typeof viewingToolbar === 'function' ? viewingToolbar(version.label + '翻書', true) : '')}
      <div id="book-spread" class="book-spread mode-${mode} ${isReader && readerTextOnly ? 'text-first' : ''} ${turnDir ? 'turning-' + turnDir : ''}">
        <div class="spread-left">${leftContent}</div>
        <div class="spread-right">
          <div>
            <div class="spread-kicker">${esc(version.label)} · ${esc(version.age)}</div>
            <h2 class="spread-title">${isReflection ? '經文・禱告・親子對話' : esc(page.title)}</h2>
            ${isReader ? `<p class="reader-page-label">第 ${safeIdx + 1} / ${totalPages} 頁</p>` : ''}
            ${rightBody}
            ${!isReader && !isReflection ? `<p class="parent-prompt"><strong>一起指一指、說一說：</strong>${esc(data.learning?.toddler?.prompts?.[safeIdx] || '畫面裏有誰？他正在做甚麼？')}<br><small>聽完這頁會停下來，準備好了再翻頁；也可由家長選擇連讀。</small></p>` : ''}
          </div>
          <div class="book-controls">
            <button id="btn-prev" class="btn-soft" type="button" ${safeIdx === 0 ? 'disabled' : ''}>← 上一頁</button>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${audioFile ? `<button id="btn-read" class="btn-main" type="button">🔊 朗讀這頁</button>` : ''}
              ${!isReflection ? `<button id="btn-autoread" class="btn-soft" type="button">${autoReading ? '⏹ 停止連讀' : '▶ 自動連讀整篇'}</button>` : ''}
              ${isReader ? `<button id="reader-art-toggle" class="btn-soft" type="button" aria-pressed="${!readerTextOnly}">${readerTextOnly ? '顯示情境插畫' : '專心讀文字'}</button>` : ''}
              ${isReader && !isReflection ? `<button id="btn-ruby" class="btn-soft" type="button" ${en ? 'hidden' : ''}>${showRuby ? '隱藏注音' : '顯示注音'}</button>` : ''}
            </div>
            <button id="btn-next" class="btn-soft" type="button" ${safeIdx === totalPages - 1 ? 'disabled' : ''}>下一頁 →</button>
          </div>
        </div>
      </div>
      <div class="book-controls" style="justify-content:center;margin-top:16px">
        <div class="book-dots" role="tablist" aria-label="頁碼導覽">
          ${Array.from({length: totalPages}, (_, i) => `<button class="book-dot ${i === safeIdx ? 'active' : ''}" data-goto="${i}" aria-label="第 ${i + 1} 頁"></button>`).join('')}
        </div>
      </div>
    </section>`;
}

function renderTheatre() {
  const segs = getTheatreSegments();
  activeClip = Math.max(0, Math.min(activeClip, segs.length - 1));
  const cur = segs[activeClip] || segs[0];
  if (stopMotion) return renderStopMotionTheatre();
  const hasVideo = showsStaticVideo();

  const stageMarkup = hasVideo
    ? `<div class="video-stage">
         <video id="chapter-video" controls playsinline preload="metadata" poster="${basePath}${data.media.poster}">
           <source src="${basePath}${data.media.video}" type="video/mp4">
           <track kind="subtitles" src="${basePath}${data.media.subtitles}" srclang="zh-TW" label="繁體中文" default>
         </video>
       </div>`
    : `<div class="audio-stage ${stagePlaying ? 'playing' : ''}" data-motion="${cur.idx % 2 === 0 ? 'in' : 'out'}">
         <div class="stage-viewport">
           ${heroScene(data.scenes[cur.scene])}
           <div class="stage-glow" aria-hidden="true"></div>
           <div class="stage-subtitle-overlay">${esc(cur.lines.join(' '))}</div>
         </div>
         <div class="stage-progress-track"><span id="stage-progress-fill" style="width:0%"></span></div>
         <div class="audio-stage-bar">
           <button id="stage-play-btn" class="btn-main" type="button">${stagePlaying ? '⏹ 停止播放' : `▶ 播放第 ${cur.idx + 1} 幕動畫`}</button>
           <span class="stage-chip">✨ 繪本微電影劇場 · 第 ${cur.idx + 1} / ${segs.length} 幕</span>
         </div>
       </div>`;

  return `
    <section class="theatre-box" data-viewing-host data-viewing-primary data-viewing-label="分段故事劇場" aria-label="分段互動故事劇場">
      ${(typeof viewingToolbar === 'function' ? viewingToolbar('分段故事劇場', true) : '')}
      <div class="theatre-topbar">
        <div>
          <strong style="font-size:18px;color:var(--green);font-family:var(--font-display)">🎬 分段故事劇場（共 ${segs.length} 幕）</strong>
          <p style="margin:2px 0 0;font-size:13px;color:#5a6b64">${hasVideo ? '點擊下方任一幕精準跳轉播放影片；開啟「逐幕停頓」方便每幕播完與孩子討論。' : '本篇為有聲繪本劇場，點擊下方任一幕即可播放台灣中文朗讀並同步展示分鏡畫面。'}</p>
        </div>
        <div class="theatre-mode-toggle" role="group" aria-label="播放模式">
          <button id="seg-pause-on" class="${theatreAutoPause ? 'active' : ''}" type="button">逐幕停頓共讀</button>
          <button id="seg-pause-off" class="${!theatreAutoPause ? 'active' : ''}" type="button">一鏡到底連播</button>
        </div>
      </div>
      ${stageMarkup}
      ${pausedPromptText ? `<div class="pause-prompt">
        <div><strong>💬 本幕停頓小提問（第 ${activeClip + 1} 幕結束）</strong><p>${esc(pausedPromptText)}</p></div>
        ${activeClip < segs.length - 1 ? `<button id="play-next-clip" class="btn-main" type="button">繼續播放第 ${activeClip + 2} 幕 →</button>` : `<span class="progress-badge" style="margin:0">🎉 故事播放完畢！</span>`}
      </div>` : ''}
      <div class="theatre-caption-bar"><strong>第 ${cur.idx + 1} 幕${titleSuffix(cur.title)}：</strong>${esc(cur.lines.join(' '))}</div>
      <div class="filmstrip" role="list" aria-label="故事分幕膠捲">
        ${segs.map(s => `<button class="clip-card ${s.idx === activeClip ? 'active' : ''}" data-clip="${s.idx}" type="button">
          <span class="clip-num">第 ${s.idx + 1} 幕</span>
          <span class="clip-title">${genericTitleEn(s.title) ? '' : esc(s.title)}</span>
          <span class="clip-time">${hasVideo ? `${s.start.toFixed(1)}s – ${s.end.toFixed(1)}s` : `約 ${Math.round(s.seconds)} 秒`}</span>
        </button>`).join('')}
      </div>
    </section>`;
}

// With a stop-motion film the theatre is just that film: no static stage, filmstrip, pause prompts or caption bar.
function renderStopMotionTheatre() {
  return `
    <section class="theatre-box stopmo-theatre" data-viewing-host data-viewing-primary data-viewing-label="定格動畫" aria-label="分段故事劇場：定格動畫">
      ${(typeof viewingToolbar === 'function' ? viewingToolbar('定格動畫') : '')}
      ${stopMotionSectionHtml(stopMotion, {theatre: true})}
    </section>`;
}

function renderComic() {
  const pages = data.versions.comic.pages;
  pageIdx = Math.max(0, Math.min(pageIdx, pages.length - 1));
  const single = comicSingleView();
  return `
    <section class="comic-sheet ${single ? 'comic-single' : ''}" data-viewing-host data-viewing-primary data-viewing-label="彩色分格漫畫" aria-label="7-9 歲多格彩色漫畫">
      ${(typeof viewingToolbar === 'function' ? viewingToolbar('彩色分格漫畫', true) : '')}
      <div class="comic-sheet-head">
        <div>
          <strong style="font-size:22px;color:var(--green);font-family:var(--font-display)">💬 彩色分格漫畫</strong>
          <p style="margin:2px 0 0;font-size:13px;color:#5a6b64">一格一格讀，或切換整頁看。點選畫格可聽朗讀；單格模式支援左右滑動與方向鍵。</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="comic-view-btn" class="btn-soft" type="button" aria-pressed="${single}">${single ? '切換整頁看' : '切換單格讀'}</button>
          <button id="comic-autoread-btn" class="btn-main" type="button">${autoReading ? '⏹ 停止連讀' : '▶ 自動連讀全篇'}</button>
          <button id="comic-ruby-btn" class="btn-soft" type="button" ${typeof isEn === 'function' && isEn() ? 'hidden' : ''}>${showRuby ? '隱藏注音' : '顯示注音'}</button>
        </div>
      </div>
      <nav class="comic-navigation" aria-label="漫畫翻格">
        <button id="comic-prev-btn" class="btn-soft" type="button" ${pageIdx === 0 ? 'disabled' : ''}>← 上一格</button>
        <span id="comic-position" role="status" aria-live="polite">第 ${pageIdx + 1} / ${pages.length} 格</span>
        <button id="comic-next-btn" class="btn-soft" type="button" ${pageIdx >= pages.length - 1 ? 'disabled' : ''}>下一格 →</button>
      </nav>
      <div class="comic-layout">
        ${pages.map((p, idx) => {
          const m = comicLayouts[idx % comicLayouts.length];
          return `<article class="c-panel ${m.span}" data-zoom="${m.zoom}" data-comic-play="${idx}" ${single && idx !== pageIdx ? 'hidden' : ''} tabindex="0" role="button" aria-label="朗讀第 ${idx + 1} 格：${esc(p.title)}">
            <div class="c-art">
              ${data.scenes[p.scene]}
              <span class="c-caption">第 ${idx + 1} 格${titleSuffix(p.title)}</span>
            </div>
            <div class="c-bubble-wrap">
              <span class="c-speaker">🔊 點擊朗讀這一格</span>
              <div class="c-bubble ${m.thought ? 'thought' : ''} ${showRuby ? '' : 'hide-ruby'}">
                ${p.passages.map(id => `<div>${annotate(data.passages[id].text, data.passages[id].zhuyin)}</div>`).join('')}
              </div>
            </div>
          </article>`;
        }).join('')}
      </div>
      <p><button class="btn-main" type="button" data-jump-faith>讀完了，一起讀經與禱告 ↓</button></p>
    </section>`;
}

function render(turnDir = '', keepAuto = false) {
  stopMotionPlayer?.capture();
  stopAudio(keepAuto);
  saveProgress();
  const modeCards = [
    ['toddler', '0–3 歲', '翻翻繪本', '單頁立體雙頁翻書'],
    ['theatre', '4–6 歲', '分段故事劇場', stopMotion ? '定格動畫・完整故事短片' : '6 幕膠捲・逐幕停頓提問'],
    ['comic', '7–9 歲', '分格彩色漫畫', '單格／整頁切換・注音漫畫'],
    ['reader', '10–12 歲', '閱讀探索讀本', '情境插畫・找線索・思考挑戰']
  ];
  let body = '';
  if (activeMode === 'toddler' || activeMode === 'reader') body = renderFlipbook(activeMode, turnDir);
  else if (activeMode === 'theatre') body = renderTheatre();
  else body = renderComic();

  const done = isStoryCompleted();
  const fav = isStoryFav();
  const prefsBar = `
    <div class="prefs-bar" aria-label="閱讀舒適度與睡前設定">
      <div class="prefs-group">
        <span>🔤 字體：</span>
        ${[[0.9, '小'], [1, '適中'], [1.15, '大'], [1.3, '特大']].map(([v, lbl]) =>
          `<button type="button" class="pref-chip ${prefs.fontScale === v ? 'active' : ''}" data-font="${v}">${lbl}</button>`).join('')}
      </div>
      <div class="prefs-group">
        <span>🔊 語速：</span>
        ${SPEED_RATES.map(v => [v, speedLabel(v)]).map(([v, lbl]) =>
          `<button type="button" class="pref-chip ${prefs.rate === v ? 'active' : ''}" data-rate="${v}">${lbl}</button>`).join('')}
      </div>
      <div class="prefs-group">
        <span>🎨 模式：</span>
        ${[['day', '☀️ 日間'], ['warm', '🕯️ 護眼'], ['night', '🌙 夜間']].map(([v, lbl]) =>
          `<button type="button" class="pref-chip ${prefs.theme === v ? 'active' : ''}" data-theme="${v}">${lbl}</button>`).join('')}
      </div>
      <div class="prefs-group" ${typeof isEn === 'function' && isEn() ? 'hidden' : ''}>
        <span>ㄅ 注音：</span>
        <button type="button" id="pref-ruby-btn" class="pref-chip ${showRuby ? 'active' : ''}">${showRuby ? '顯示中' : '已隱藏'}</button>
      </div>
      <div class="prefs-group">
        <span>⏰ 睡前定時：</span>
        ${[[0, '關'], [10, '10分'], [20, '20分'], [30, '30分']].map(([m, lbl]) =>
          `<button type="button" class="pref-chip ${sleepMinutes === m ? 'active' : ''}" data-sleep="${m}">${lbl}</button>`).join('')}
        <span id="sleep-countdown" class="sleep-badge"></span>
      </div>
      <button id="star-checkin-btn" type="button" class="${done ? 'btn-soft star-done-btn' : 'btn-main'}">${done ? '🌟 已完成共讀（已集星）' : '⭐ 讀完打卡集星星'}</button>
    </div>`;

  const en = typeof isEn === 'function' && isEn();
  const offlineLabel = offlineBusy ? '⏳ 保存中…' : offlineStatus || (offlineSaved ? '✅ 已離線保存' : '📥 離線保存本篇');

  root.innerHTML = `
    <div class="exp-hero">
      <div class="exp-hero-left">
        <div class="unit-medallion"><span class="unit-char"${en ? ' data-no-i18n' : ''}>${esc(unitChar)}</span><span class="unit-en">${esc(unitEn)}</span></div>
        <div>
          <p class="eyebrow" style="margin:0">${en ? esc(enEyebrow()) : `${esc(data.story.sourceId)} · ${esc(data.story.category)}`}</p>
          <h1>${esc(data.story.title)}</h1>
          <p>${esc(data.story.description)}</p>
        </div>
      </div>
      <div class="exp-hero-actions">
        <button id="fav-story-btn" type="button" class="btn-soft ${fav ? 'fav-active' : ''}">${fav ? '❤️ 已收藏' : '🤍 收藏'}</button>
        <button id="share-story-btn" type="button" class="btn-soft">${shareStatus || '🔗 分享這篇'}</button>
        <button id="print-story-btn" type="button" class="btn-soft">🖨️ 列印學習單</button>
        ${typeof caches !== 'undefined' ? `<button id="offline-story-btn" type="button" class="btn-soft ${offlineSaved ? 'offline-done' : ''}" ${offlineBusy ? 'disabled' : ''}>${offlineLabel}</button>` : ''}
        ${stopMotion ? stopMotionHeroButtonHtml() : ''}
      </div>
    </div>
    ${en && !hasStoryEn ? `<p class="i18n-coming-soon-banner" role="status">${esc(typeof t === 'function' ? t('本篇故事英文版即將推出。') : 'English for this story is coming soon.')}</p>` : ''}
    <div class="mode-switcher" role="tablist" aria-label="選擇分齡體驗方式">
      ${modeCards.map(([id, age, label, desc]) => `
        <button class="mode-pill ${activeMode === id ? 'active' : ''}" data-mode="${id}" type="button" role="tab" aria-selected="${activeMode === id}">
          <small>${age}</small><strong>${label}</strong><span>${desc}</span>
        </button>`).join('')}
    </div>
    ${activeMode === 'toddler' ? `<details class="parent-settings"><summary>家長設定：字級、語速、注音與睡前定時</summary>${prefsBar}</details>` : prefsBar}
    <div class="narration-feedback">
      <span id="narration-status" role="status" aria-live="polite"></span>
      <button id="narration-stop" class="btn-soft" type="button" hidden>⏹ 停止朗讀</button>
      <button id="narration-retry" class="btn-soft" type="button" hidden>重新播放這一段</button>
    </div>
    <div class="faith-route"><strong>故事 → 讀經 → 禱告 → 生活實行</strong>
      <button class="btn-soft" type="button" data-jump-faith>前往經文與禱告 ↓</button>
      <label><input id="auto-faith" type="checkbox" ${autoFaith ? 'checked' : ''}>故事播放結束後，接續朗讀經文與禱告</label></div>
    ${body}
    ${activeMode === 'reader' ? renderReaderChallenge() : ''}
    ${stopMotion && activeMode !== 'theatre' && typeof stopMotionSectionHtml === 'function' ? stopMotionSectionHtml(stopMotion) : ''}
    ${renderFaithEnding()}
    ${renderLearningCard(activeMode)}
    ${renderNotesCard()}
    ${renderStoryNav()}`;

  if (typeof afterViewingRender === 'function') afterViewingRender(root);
  stopMotionPlayer?.restore();
  updateSleepBadge();
  root.querySelector('#auto-faith')?.addEventListener('change', e => { autoFaith = e.target.checked; });
  root.querySelectorAll('[data-faith]').forEach(b => b.addEventListener('click', () => playFaith(b.dataset.faith)));
  root.querySelector('#faith-stop')?.addEventListener('click', () => {
    faithVoice.stop(); root.querySelector('#faith-status').textContent = '已停止朗讀。';
  });
  root.querySelectorAll('[data-jump-faith]').forEach(b => b.addEventListener('click', () => {
    const card = root.querySelector('#faith-ending'); card.focus({preventScroll:true}); card.scrollIntoView({block:'start'});
  }));
  root.querySelectorAll('[data-challenge]').forEach(el => el.addEventListener('input', () => {
    const status = root.querySelector('#challenge-status');
    try {
      const key = `family-story-365-challenge:${slug}`;
      let notes; try { notes = JSON.parse(localStorage.getItem(key) || '{}'); } catch { notes = {}; }
      if (!notes || typeof notes !== 'object' || Array.isArray(notes)) notes = {};
      notes[el.dataset.challenge] = el.value;
      localStorage.setItem(key, JSON.stringify(notes)); status.textContent = '探索筆記已存於這台裝置。';
    } catch { status.textContent = '這台裝置無法保存筆記，離開前請先自行複製。'; }
  }));
  root.querySelector('#narration-stop')?.addEventListener('click', () => stopAudio());
  root.querySelector('#narration-retry')?.addEventListener('click', () => retryNarration?.());
  root.querySelector('#fav-story-btn')?.addEventListener('click', () => { toggleStoryFav(); render(); });
  root.querySelector('#share-story-btn')?.addEventListener('click', () => { shareCurrentStory(); });
  root.querySelector('#print-story-btn')?.addEventListener('click', () => { window.print(); });
  root.querySelector('#offline-story-btn')?.addEventListener('click', () => { saveStoryOffline(); });
  root.querySelector('#story-note-input')?.addEventListener('input', e => {
    const saved = saveNote(e.target.value);
    const hint = root.querySelector('#note-saved-hint');
    if (hint) hint.textContent = !saved ? '無法保存親子小記，離開前請先複製內容。' : e.target.value.trim() ? `已自動儲存（${new Date().toLocaleTimeString(typeof isEn === 'function' && isEn() ? 'en-US' : 'zh-TW', {hour: '2-digit', minute: '2-digit'})}）` : '自動存於本機，並隨備份檔匯出';
  });
  root.querySelectorAll('[data-font]').forEach(b => b.addEventListener('click', () => {
    prefs.fontScale = Number(b.dataset.font); savePrefs(prefs); render();
  }));
  { const vid0 = root.querySelector('#chapter-video'); if (vid0) vid0.playbackRate = prefs.rate; }
  root.querySelectorAll('[data-rate]').forEach(b => b.addEventListener('click', () => {
    prefs.rate = Number(b.dataset.rate); savePrefs(prefs);
    applyLiveRate();
    render();
  }));
  root.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
    prefs.theme = b.dataset.theme; savePrefs(prefs); render();
  }));
  root.querySelector('#pref-ruby-btn')?.addEventListener('click', () => {
    showRuby = !showRuby; prefs.showRuby = showRuby; savePrefs(prefs); render();
  });
  root.querySelectorAll('[data-sleep]').forEach(b => b.addEventListener('click', () => {
    setSleepTimer(Number(b.dataset.sleep)); render();
  }));
  root.querySelector('#star-checkin-btn')?.addEventListener('click', () => {
    markStoryComplete(); render();
  });

  root.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeMode = btn.dataset.mode;
      pageIdx = 0;
      pausedPromptText = '';
      render();
    });
  });

  if (activeMode === 'toddler' || activeMode === 'reader') {
    const total = data.versions[activeMode].pages.length + 1;
    root.querySelector('#btn-prev')?.addEventListener('click', () => { if (pageIdx > 0) { pageIdx--; render('prev'); } });
    root.querySelector('#btn-next')?.addEventListener('click', () => { if (pageIdx < total - 1) { pageIdx++; render('next'); } });
    root.querySelectorAll('[data-goto]').forEach(dot => dot.addEventListener('click', () => {
      const target = Number(dot.dataset.goto);
      const dir = target > pageIdx ? 'next' : 'prev';
      pageIdx = target;
      render(dir);
    }));
    root.querySelector('#reader-art-toggle')?.addEventListener('click', () => { readerTextOnly = !readerTextOnly; render(); });
    root.querySelector('#btn-ruby')?.addEventListener('click', () => { showRuby = !showRuby; prefs.showRuby = showRuby; savePrefs(prefs); render(); });
    root.querySelector('#btn-read')?.addEventListener('click', () => {
      if (currentAudio) { stopAudio(); return; }
      const file = data.audio[activeMode][pageIdx];
      if (file) playAudio(file, () => {
        if (pageIdx === data.versions[activeMode].pages.length - 1) { pageIdx++; render('next'); finishStory(); }
      }, `第 ${pageIdx + 1} 頁`);
    });
    const playFlipSequence = idx => {
      const audioList = data.audio[activeMode] || [];
      if (!autoReading || idx >= audioList.length) { autoReading = false; render(); return; }
      if (idx !== pageIdx) { pageIdx = idx; render('next', true); }
      const file = audioList[idx];
      if (!file) { autoReading = false; render(); return; }
      playAudio(file, () => {
        if (!autoReading) return;
        if (idx + 1 < audioList.length) playFlipSequence(idx + 1);
        else { autoReading = false; pageIdx = audioList.length; render('next'); finishStory(); }
      }, `第 ${idx + 1} 頁`, true);
    };
    root.querySelector('#btn-autoread')?.addEventListener('click', () => {
      if (autoReading) { stopAudio(); render(); return; }
      autoReading = true;
      render('', true);
      playFlipSequence(pageIdx);
    });
    const spread = root.querySelector('#book-spread');
    let touchStart = null;
    spread?.addEventListener('touchstart', e => {
      touchStart = e.touches.length === 1 ? {x: e.touches[0].clientX, y: e.touches[0].clientY} : null;
    }, {passive: true});
    spread?.addEventListener('touchend', e => {
      if (!touchStart) return;
      const dx = e.changedTouches[0].clientX - touchStart.x;
      const dy = e.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) <= Math.abs(dy) * 1.5) return;
      if (dx < -50 && pageIdx < total - 1) { pageIdx++; render('next'); }
      else if (dx > 50 && pageIdx > 0) { pageIdx--; render('prev'); }
    }, {passive: true});
  }

  if (activeMode === 'theatre' && stopMotion) {
    root.querySelector('#stop-motion-video')?.addEventListener('ended', finishStory);
  } else if (activeMode === 'theatre') {
    const segs = getTheatreSegments();
    const hasVideo = showsStaticVideo();
    const playClip = idx => {
      activeClip = idx;
      pausedPromptText = '';
      render();
      const seg = segs[idx];
      if (!seg) return;
      if (hasVideo) {
        const v = root.querySelector('#chapter-video');
        if (v) { v.currentTime = seg.start; v.play().catch(() => {}); }
      } else {
        playAudio(seg.audio, () => {
          stagePlaying = false;
          if (idx === segs.length - 1) { render(); finishStory(); }
          else if (theatreAutoPause) {
            pausedPromptText = promptForClip(idx, segs.length);
            render();
          } else if (idx < segs.length - 1) {
            playClip(idx + 1);
          } else {
            render();
          }
        }, `第 ${idx + 1} 幕`);
        stagePlaying = true;
        if (currentAudio) {
          currentAudio.ontimeupdate = () => {
            const fill = root.querySelector('#stage-progress-fill');
            if (fill && currentAudio?.duration) {
              fill.style.width = `${Math.min(100, (currentAudio.currentTime / currentAudio.duration) * 100).toFixed(1)}%`;
            }
          };
        }
        const stageEl = root.querySelector('.audio-stage');
        if (stageEl) {
          stageEl.classList.remove('playing');
          void stageEl.offsetWidth; // 重新觸發該幕 Ken Burns 鏡頭動畫
          stageEl.classList.add('playing');
          stageEl.dataset.motion = idx % 2 === 0 ? 'in' : 'out';
        }
        const btn = root.querySelector('#stage-play-btn');
        if (btn) btn.textContent = '⏹ 停止播放';
      }
    };

    root.querySelector('#seg-pause-on')?.addEventListener('click', () => { theatreAutoPause = true; render(); });
    root.querySelector('#seg-pause-off')?.addEventListener('click', () => { theatreAutoPause = false; pausedPromptText = ''; render(); });
    root.querySelectorAll('[data-clip]').forEach(btn => btn.addEventListener('click', () => playClip(Number(btn.dataset.clip))));
    root.querySelector('#play-next-clip')?.addEventListener('click', () => playClip(activeClip + 1));
    root.querySelector('#stage-play-btn')?.addEventListener('click', () => {
      if (stagePlaying || currentAudio) { stopAudio(); render(); }
      else playClip(activeClip);
    });
    const audioStage = root.querySelector('.audio-stage');
    let stageTouchX = 0;
    audioStage?.addEventListener('touchstart', e => { stageTouchX = e.changedTouches[0].clientX; }, {passive: true});
    audioStage?.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - stageTouchX;
      if (dx < -45 && activeClip < segs.length - 1) playClip(activeClip + 1);
      else if (dx > 45 && activeClip > 0) playClip(activeClip - 1);
    }, {passive: true});

    const video = root.querySelector('#chapter-video');
    if (video) {
      video.addEventListener('play', () => stopAudio());
      video.addEventListener('ended', finishStory);
      video.addEventListener('timeupdate', () => {
        const t = video.currentTime;
        const seg = segs[activeClip];
        if (!seg) return;
        if (theatreAutoPause && t >= seg.end - 0.12 && !video.paused) {
          video.pause();
          pausedPromptText = promptForClip(activeClip, segs.length);
          render();
          const v2 = root.querySelector('#chapter-video');
          if (v2) v2.currentTime = seg.end;
          if (activeClip === segs.length - 1) finishStory();
        } else if (!theatreAutoPause) {
          const found = segs.findIndex(s => t >= s.start && t < s.end);
          if (found !== -1 && found !== activeClip) {
            activeClip = found;
            root.querySelectorAll('.clip-card').forEach((el, i) => el.classList.toggle('active', i === activeClip));
            const bar = root.querySelector('.theatre-caption-bar');
            if (bar) bar.innerHTML = `<strong>第 ${segs[activeClip].idx + 1} 幕${titleSuffix(segs[activeClip].title)}：</strong>${esc(segs[activeClip].lines.join(' '))}`;
          }
        }
      });
    }
  }

  if (activeMode === 'comic') {
    root.querySelector('#comic-ruby-btn')?.addEventListener('click', () => { showRuby = !showRuby; prefs.showRuby = showRuby; savePrefs(prefs); render(); });
    const panels = [...root.querySelectorAll('[data-comic-play]')];
    const selectComicPanel = (idx, stop = true) => {
      if (idx < 0 || idx >= panels.length) return;
      if (stop) {
        stopAudio();
        panels.forEach(el => el.classList.remove('speaking'));
        const button = root.querySelector('#comic-autoread-btn');
        if (button) button.textContent = '▶ 自動連讀全篇';
      }
      pageIdx = idx;
      const single = comicSingleView();
      panels.forEach((el, i) => { el.hidden = single && i !== idx; });
      root.querySelector('#comic-prev-btn').disabled = idx === 0;
      root.querySelector('#comic-next-btn').disabled = idx === panels.length - 1;
      root.querySelector('#comic-position').textContent = `第 ${idx + 1} / ${panels.length} 格`;
      saveProgress();
    };
    root.querySelector('#comic-view-btn')?.addEventListener('click', () => {
      comicView = comicSingleView() ? 'all' : 'single'; render();
      root.querySelector('#comic-view-btn')?.focus?.();
    });
    root.querySelector('#comic-prev-btn')?.addEventListener('click', () => selectComicPanel(pageIdx - 1));
    root.querySelector('#comic-next-btn')?.addEventListener('click', () => selectComicPanel(pageIdx + 1));
    const sheet = root.querySelector('.comic-sheet');
    sheet?.addEventListener('keydown', e => {
      if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); selectComicPanel(pageIdx + (e.key === 'ArrowRight' ? 1 : -1));
      }
    });
    let comicTouch = null;
    sheet?.addEventListener('touchstart', e => {
      comicTouch = e.touches.length === 1 ? {x: e.touches[0].clientX, y: e.touches[0].clientY} : null;
    }, {passive: true});
    sheet?.addEventListener('touchend', e => {
      if (!comicTouch || !comicSingleView()) return;
      const dx = e.changedTouches[0].clientX - comicTouch.x;
      const dy = e.changedTouches[0].clientY - comicTouch.y;
      comicTouch = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) selectComicPanel(pageIdx + (dx < 0 ? 1 : -1));
    }, {passive: true});
    const playComicPanel = (idx, chain = false) => {
      const panel = panels[idx];
      const file = data.audio.comic[idx];
      if (!panel || !file) { autoReading = false; render(); return; }
      selectComicPanel(idx, false);
      panels.forEach(el => el.classList.remove('speaking'));
      panel.scrollIntoView?.({behavior: 'smooth', block: 'nearest'});
      playAudio(file, () => {
        panel.classList.remove('speaking');
        if (chain && autoReading && idx + 1 < panels.length) playComicPanel(idx + 1, true);
        else { autoReading = false; syncNarrationUI(); if (idx === panels.length - 1) finishStory(); }
      }, `第 ${idx + 1} 格`, chain);
      panel.classList.add('speaking');
    };
    root.querySelector('#comic-autoread-btn')?.addEventListener('click', () => {
      if (autoReading) { stopAudio(); render(); return; }
      autoReading = true;
      const b = root.querySelector('#comic-autoread-btn');
      if (b) b.textContent = '⏹ 停止連讀';
      playComicPanel(comicSingleView() ? pageIdx : 0, true);
    });
    panels.forEach(panel => {
      const trigger = () => playComicPanel(Number(panel.dataset.comicPlay), false);
      panel.addEventListener('click', trigger);
      panel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trigger(); } });
    });
  }
}

window.addEventListener('pagehide', () => stopAudio());
// Delegated so the hero button also works when the section is inserted after first render.
document.addEventListener('click', e => {
  if (e.target?.closest?.('[data-jump-stopmo]') && root.contains(e.target)) scrollToStopMotion(root);
});
// Insert the section without a full render() so narration that is already playing keeps going.
// The theatre swaps its narrated stage for the film right away when nothing is playing; otherwise on the next render().
function showStopMotion(info) {
  if (!info || stopMotion) return;
  stopMotion = info;
  if (root.querySelector('#stop-motion')) return;
  if (activeMode === 'theatre' && !currentAudio && !stagePlaying) { render(); return; }
  root.querySelector('.exp-hero-actions')?.insertAdjacentHTML('beforeend', stopMotionHeroButtonHtml());
  const faith = root.querySelector('#faith-ending');
  if (faith) faith.insertAdjacentHTML('beforebegin', stopMotionSectionHtml(info));
}
document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });

// Speed chips inside each viewing host (they stay reachable in full screen / cast, where the settings bar is hidden).
document.addEventListener('click', e => {
  const b = e.target?.closest?.('[data-speed]');
  if (!b || !root.contains(b)) return;
  const v = Number(b.dataset.speed);
  if (!SPEED_RATES.includes(v)) return;
  prefs.rate = v; savePrefs(prefs); applyLiveRate();
});

window.addEventListener('keydown', e => {
  if (!data || (activeMode !== 'toddler' && activeMode !== 'reader')) return;
  if (/INPUT|TEXTAREA|SELECT|VIDEO/.test(e.target?.tagName) || e.target?.isContentEditable) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') e.preventDefault();
  const total = data.versions[activeMode].pages.length + 1;
  if (e.key === 'ArrowRight' && pageIdx < total - 1) { pageIdx++; render('next'); }
  else if (e.key === 'ArrowLeft' && pageIdx > 0) { pageIdx--; render('prev'); }
});

if (typeof installViewingDisplay === 'function') installViewingDisplay(document);

// The scene on screen is the page's main image: never lazy, fetched ahead of other images.
function heroScene(html) {
  if (typeof html !== 'string' || !/^\s*<img\b/i.test(html) || /\bfetchpriority=/i.test(html)) return html;
  return html.replace(/\sloading="lazy"/i, ' loading="eager"').replace(/<img\b/i, '<img fetchpriority="high"');
}

function storyJson(url) {
  return typeof swrFetch === 'function' ? swrFetch(url) : fetch(url, {cache: 'no-cache'});
}

try {
  const [sRes, mRes, cRes] = await Promise.all([
    // SWR: cached (or prefetched from the shelf) JSON renders instantly; the network refresh is used next time.
    storyJson(`${basePath}story.json`),
    storyJson(`${basePath}narration-assets.json`),
    storyJson('./stories/index.json')
  ]);
  if (!sRes.ok) throw new Error('找不到故事');
  data = await sRes.json();
  if (isHans()) data = hansDeep(data);
  // Probe in parallel with the rest of loading; the first render waits for it (bounded) so a static video never flashes first.
  const stopMotionProbe = detectStopMotion(basePath, data.stopMotion).catch(() => null);
  manifest = mRes.ok ? await mRes.json() : null;
  catalogList = cRes.ok ? await cRes.json() : [];
  if (isHans()) catalogList = hansDeep(catalogList);

  unitChar = data.story.source?.unit || String(data.story.sourceId || '真').slice(0, 1);
  const info = unitMap[unitChar] || {en: data.story.source?.english || 'Genuine', group: 1};
  unitEn = data.story.source?.english || info.en;
  if (document.documentElement?.dataset) document.documentElement.dataset.themeGroup = String(info.group);

  if (typeof isEn === 'function' && isEn()) {
    const [storyEn, indexEn] = await Promise.all([
      fetchOptionalJson(`${basePath}story.en.json`),
      fetchOptionalJson('./stories/index.en.json')
    ]);
    if (storyEn && typeof storyEn === 'object' && !Array.isArray(storyEn) && Object.keys(storyEn).some(k => !k.startsWith('_'))) {
      hasStoryEn = true;
      storyAudioEn = Boolean(storyEn._meta?.audioEn);
      applyStoryEn(data, storyEn);
      if (storyAudioEn) {
        const mEn = await fetchOptionalJson(`${basePath}narration-assets.en.json`);
        if (mEn && Array.isArray(mEn.pages)) {
          manifest = mEn;
          hasManifestEn = true;
        }
      }
    }
    if (indexEn && typeof indexEn === 'object' && !Array.isArray(indexEn)) {
      for (const item of catalogList) {
        const tr = indexEn[item.slug];
        if (tr && typeof tr === 'object') {
          if (typeof tr.title === 'string' && tr.title.trim()) item.title = tr.title;
          if (typeof tr.description === 'string' && tr.description.trim()) item.description = tr.description;
        }
      }
    }
  }

  document.title = (typeof isEn === 'function' && isEn())
    ? `${data.story.title} | Family Time 365`
    : `${data.story.title}｜家庭時光365`;

  loadInitialRoute();
  const PROBE_PENDING = Symbol('pending');
  const early = await settleWithin(stopMotionProbe, STOP_MOTION_WAIT_MS, PROBE_PENDING);
  if (early !== PROBE_PENDING) stopMotion = early;
  await checkOfflineStatus();
  render();
  // Too slow to decide before first render: keep the original layout if it shows a static video; otherwise add the film late.
  if (early === PROBE_PENDING && !showsStaticVideo()) stopMotionProbe.then(showStopMotion);
} catch {
  root.innerHTML = '<section class="library-header"><h1>暫時無法載入故事</h1><p>請確認網址，或重新整理再試一次。</p><a href="./index.html">回故事書架</a></section>';
}
