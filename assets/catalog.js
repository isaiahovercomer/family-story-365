import {ready, isEn, isHans, toHans, hansDeep, enDayLabel, fetchOptionalJson, t, escHtml} from './i18n.js';
import {swrFetch} from './swr-cache.js';
import {backupKey, collectBackup, mergeBackup} from './backup.js';
await ready;

const _en = () => typeof isEn === 'function' && isEn();
const catalog = document.querySelector('#catalog');
const controls = document.getElementById?.('catalog-controls');
const unitBar = document.getElementById?.('catalog-units');
const statusBar = document.getElementById?.('status-filters');
const searchInput = document.getElementById?.('catalog-search');
const moreBox = document.getElementById?.('catalog-more');
const spotlightBox = document.getElementById?.('daily-spotlight');
const legacyHash = /^#(?:story(?:\/|$)|home$|library$)/;
const modeLabels = {toddler: '繪本共讀', theatre: '故事劇場', comic: '彩色漫畫', reader: '自主閱讀'};
const FAVS_KEY = 'family-story-365-favs-v1';
const LAST_READ_KEY = 'family-story-365-last-read-v1';
const PAGE_SIZE = 24;

// 00性格 + 30 品格單元對應原書英文單詞與「每三個一組」色系編號（1–10）
const unitMeta = {
  性格: {en: 'Character', group: 1, index: 0},
  真: {en: 'Genuine', group: 1, index: 1}, 準: {en: 'Exact', group: 1, index: 2}, 緊: {en: 'Strict', group: 1, index: 3},
  勤: {en: 'Diligent', group: 2, index: 4}, 大: {en: 'Broad', group: 2, index: 5}, 細: {en: 'Fine', group: 2, index: 6},
  穩: {en: 'Stable', group: 3, index: 7}, 忍: {en: 'Patient', group: 3, index: 8}, 深: {en: 'Deep', group: 3, index: 9},
  純: {en: 'Pure', group: 4, index: 10}, 正: {en: 'Just', group: 4, index: 11}, 靜: {en: 'Calm', group: 4, index: 12},
  專: {en: 'Single', group: 5, index: 13}, 公: {en: 'Corporate', group: 5, index: 14}, 敞: {en: 'Open', group: 5, index: 15},
  親: {en: 'Affectionate', group: 6, index: 16}, 熱: {en: 'Ardent', group: 6, index: 17}, 就: {en: 'Accommodating', group: 6, index: 18},
  剛: {en: 'Strong', group: 7, index: 19}, 柔: {en: 'Pliant', group: 7, index: 20}, 順: {en: 'Submissive', group: 7, index: 21},
  苦: {en: 'Suffering', group: 8, index: 22}, 低: {en: 'Lowly', group: 8, index: 23}, 貧: {en: 'Poor', group: 8, index: 24},
  恆: {en: 'Steadfast', group: 9, index: 25}, 難: {en: 'Enduring', group: 9, index: 26}, 壓: {en: 'Bearing', group: 9, index: 27},
  明: {en: 'Clear', group: 10, index: 28}, 厚: {en: 'Magnanimous', group: 10, index: 29}, 重: {en: 'Grave', group: 10, index: 30}
};

if (typeof isHans === 'function' && isHans()) {
  for (const [key, value] of Object.entries(unitMeta)) unitMeta[toHans(key)] = value;
}

function readStars() {
  if (typeof localStorage === 'undefined') return {completed: [], dates: []};
  try {
    const raw = JSON.parse(localStorage.getItem('family-story-365-stars-v1') || '{}');
    return {
      completed: Array.isArray(raw.completed) ? raw.completed : [],
      dates: Array.isArray(raw.dates) ? raw.dates : []
    };
  } catch { return {completed: [], dates: []}; }
}

function readFavs() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(FAVS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}

function toggleFav(slug) {
  const favs = readFavs();
  const idx = favs.indexOf(slug);
  if (idx >= 0) favs.splice(idx, 1);
  else favs.push(slug);
  try { localStorage.setItem?.(FAVS_KEY, JSON.stringify(favs)); } catch { /* ignore */ }
  return idx < 0;
}

function readLastRead() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_READ_KEY) || 'null');
    if (raw && typeof raw.slug === 'string') return raw;
  } catch { /* ignore */ }
  return null;
}

function getDayOfYear() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  return Math.max(1, Math.floor((now - start) / 86400000));
}

function calcStreak(dates) {
  if (!dates.length) return 0;
  const set = new Set(dates);
  let streak = 0;
  const d = new Date();
  for (let i = 0; i < 400; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (set.has(key)) { streak++; d.setDate(d.getDate() - 1); }
    else if (i === 0) { d.setDate(d.getDate() - 1); }
    else break;
  }
  return streak;
}

function getUnitInfo(story) {
  const unit = story.source?.unit || '真';
  const info = unitMeta[unit] || {en: story.source?.english || 'Genuine', group: 1, index: 99};
  return {unit, en: story.source?.english || info.en, group: info.group, index: info.index};
}

function setThemeGroup(group) {
  if (typeof document !== 'undefined' && document.documentElement?.dataset) {
    document.documentElement.dataset.themeGroup = String(group || 1);
  }
}

function redirectLegacy() {
  if (!legacyHash.test(location.hash)) return false;
  location.replace(`./story.html?s=ice-cream-money${location.hash}`);
  return true;
}
window.addEventListener('hashchange', redirectLegacy);

function readProgress(slug) {
  if (typeof localStorage === 'undefined') return null;
  try {
    const key = slug === 'ice-cream-money' ? 'family-story-365-progress-v1' : `family-story-365-progress-v1:${slug}`;
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && typeof saved.mode === 'string' && Object.hasOwn(modeLabels, saved.mode) && Number.isFinite(Number(saved.page))) {
      return {mode: saved.mode, page: Math.max(0, Math.floor(Number(saved.page)))};
    }
  } catch { /* 隱私模式或損壞資料不影響目錄顯示 */ }
  return null;
}

if (!redirectLegacy()) {
  try {
    // SWR: a cached catalog renders instantly while the network copy refreshes in the background.
    const fetchIndex = () => typeof swrFetch === 'function' ? swrFetch('./stories/index.json') : fetch('./stories/index.json', {cache: 'no-cache'});
    const [response, indexEn] = _en()
      ? await Promise.all([
          fetchIndex(),
          fetchOptionalJson('./stories/index.en.json')
        ])
      : [await fetchIndex(), null];
    if (!response.ok) throw new Error('目錄載入失敗');
    const fetchedStories = await response.json();
    const allStories = (typeof isHans === 'function' && isHans() ? hansDeep(fetchedStories) : fetchedStories).sort((a, b) => a.order - b.order || b.published.localeCompare(a.published));
    if (_en() && indexEn && typeof indexEn === 'object' && !Array.isArray(indexEn)) {
      for (const s of allStories) {
        const tr = indexEn[s.slug];
        if (tr && typeof tr === 'object') {
          s.zhTitle = s.title;
          s.zhDescription = s.description;
          if (typeof tr.title === 'string' && tr.title.trim()) s.title = tr.title;
          if (typeof tr.description === 'string' && tr.description.trim()) s.description = tr.description;
        }
      }
    }
    let activeUnit = 'all';
    let activeStatus = 'all';
    let query = '';
    let visibleLimit = PAGE_SIZE;

    const renderSpotlight = () => {
      if (!spotlightBox || !allStories.length) return;
      spotlightBox.textContent = '';
      const dayNum = getDayOfYear();
      const todayStory = allStories[(dayNum - 1) % allStories.length];
      const todayInfo = getUnitInfo(todayStory);

      const makeSpotCard = (kicker, story, info, note, primary) => {
        const a = document.createElement('a');
        a.className = `spot-card ${primary ? 'spot-primary' : 'spot-continue'}`;
        a.setAttribute?.('data-theme-group', String(info.group));
        a.href = `./story.html?s=${encodeURIComponent(story.slug)}`;
        const img = document.createElement('img');
        img.className = 'spot-thumb';
        img.src = `./stories/${story.slug}/${story.cover}`;
        img.alt = ''; img.decoding = 'async';
        // Today's pick is the first image above the fold on phones.
        if (primary) img.setAttribute?.('fetchpriority', 'high');
        const body = document.createElement('div');
        body.className = 'spot-body';
        const k = document.createElement('span');
        k.className = 'spot-kicker';
        k.textContent = kicker;
        const h = document.createElement('strong');
        h.textContent = _en() ? `${info.en} · ${story.title}` : `${info.unit} · ${story.title}`;
        const p = document.createElement('small');
        p.textContent = note;
        body.append(k, h, p);
        a.append(img, body);
        return a;
      };

      spotlightBox.append(makeSpotCard(
        _en() ? `☀️ Today's Pick (Day ${dayNum})` : `☀️ 今日推薦（第 ${dayNum} 天）`,
        todayStory,
        todayInfo,
        _en()
          ? `${todayInfo.en}${todayStory.source?.dayLabel ? ' · ' + enDayLabel(todayStory.source.dayLabel) : ''} — Tap to start today's family story →`
          : `${todayInfo.unit} ${todayInfo.en} · ${todayStory.source?.dayLabel || ''} — 點擊開始今日親子共讀 →`,
        true
      ));

      const last = readLastRead();
      let resumeStory = last ? allStories.find(s => s.slug === last.slug) : null;
      let resumeProg = resumeStory ? readProgress(resumeStory.slug) : null;
      if (!resumeStory) {
        resumeStory = allStories.find(s => readProgress(s.slug));
        resumeProg = resumeStory ? readProgress(resumeStory.slug) : null;
      }
      if (resumeStory && resumeProg) {
        const rInfo = getUnitInfo(resumeStory);
        const enModes = {toddler: 'Picture Book', theatre: 'Story Theater', comic: 'Comic', reader: 'Reader'};
        spotlightBox.append(makeSpotCard(
          _en() ? '📖 Continue Reading' : '📖 繼續上次共讀',
          resumeStory,
          rInfo,
          _en()
            ? `Last read: ${enModes[resumeProg.mode]} · Page ${resumeProg.page + 1} — Continue →`
            : `上次讀到：${modeLabels[resumeProg.mode]} 第 ${resumeProg.page + 1} 頁 — 一鍵接續 →`,
          false
        ));
      }
      spotlightBox.hidden = false;
    };

    const renderStatusChips = () => {
      if (!statusBar) return;
      const stars = readStars();
      const favs = readFavs();
      const doneSet = new Set(stars.completed);
      const favSet = new Set(favs);
      const unreadCount = allStories.filter(s => !doneSet.has(s.slug)).length;
      const items = [
        ['all', `全部狀態`],
        ['unread', `未讀（${unreadCount}）`],
        ['done', `已讀 ⭐（${doneSet.size}）`],
        ['fav', `收藏 ❤️（${favSet.size}）`]
      ];
      statusBar.textContent = '';
      for (const [val, label] of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = activeStatus === val ? 'status-chip active' : 'status-chip';
        btn.textContent = label;
        btn.setAttribute?.('aria-pressed', String(activeStatus === val));
        btn.addEventListener?.('click', () => {
          activeStatus = val;
          visibleLimit = PAGE_SIZE;
          renderStatusChips();
          renderStories();
        });
        statusBar.append(btn);
      }
    };

    const renderStories = () => {
      const normalized = (typeof isHans === 'function' && isHans() ? toHans(query.trim()) : query.trim()).toLowerCase();
      const stars = readStars();
      const favs = readFavs();
      const doneSet = new Set(stars.completed);
      const favSet = new Set(favs);

      const filtered = allStories.filter(story => {
        const info = getUnitInfo(story);
        if (activeUnit !== 'all' && info.unit !== activeUnit) return false;
        if (activeStatus === 'unread' && doneSet.has(story.slug)) return false;
        if (activeStatus === 'done' && !doneSet.has(story.slug)) return false;
        if (activeStatus === 'fav' && !favSet.has(story.slug)) return false;
        if (!normalized) return true;
        const haystack = (_en()
          ? [story.title, story.description, story.zhTitle, story.zhDescription, info.unit, info.en, story.source?.dayLabel, enDayLabel(story.source?.dayLabel), story.slug]
          : [story.title, story.description, info.unit, info.en, story.source?.dayLabel, story.slug]
        ).filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(normalized);
      });

      const toShow = moreBox ? filtered.slice(0, visibleLimit) : filtered;
      catalog.textContent = '';
      for (const story of toShow) {
        const info = getUnitInfo(story);
        const card = document.createElement('a');
        card.className = 'story-card';
        card.setAttribute?.('data-theme-group', String(info.group));
        card.href = `./story.html?s=${encodeURIComponent(story.slug)}`;
        const cover = document.createElement('img');
        cover.className = 'catalog-cover';
        cover.src = `./stories/${story.slug}/${story.cover}`;
        cover.alt = ''; cover.loading = 'lazy'; cover.decoding = 'async';
        const copy = document.createElement('div');
        copy.className = 'story-card-copy';

        const unitTag = document.createElement('div');
        unitTag.className = 'card-unit-tag';
        const seal = document.createElement('span');
        seal.className = 'unit-seal-sm';
        if (_en()) seal.setAttribute?.('data-no-i18n', '');
        seal.textContent = info.unit;
        const enWord = document.createElement('span');
        enWord.className = 'unit-en-sm';
        enWord.textContent = info.en;
        const dayText = document.createElement('span');
        dayText.className = 'unit-day-sm';
        dayText.textContent = _en() ? enDayLabel(story.source?.dayLabel || '') : (story.source?.dayLabel || '');
        const isFav = favSet.has(story.slug);
        const favBtn = document.createElement('button');
        favBtn.type = 'button';
        favBtn.className = isFav ? 'card-fav-btn active' : 'card-fav-btn';
        favBtn.textContent = isFav ? '❤️' : '🤍';
        favBtn.setAttribute?.('aria-label', isFav ? '取消收藏' : '加入收藏');
        favBtn.addEventListener?.('click', e => {
          e.preventDefault?.();
          e.stopPropagation?.();
          toggleFav(story.slug);
          renderStatusChips();
          renderStories();
        });
        unitTag.append(seal, enWord, dayText, favBtn);
        copy.append(unitTag);

        const ageNum = String(story.ages || '').replace(/[^0-9–-]/g, '');
        const meta = _en()
          ? [ageNum ? `Ages ${ageNum}` : '', story.published].filter(Boolean).join(' · ')
          : [`適合 ${story.ages}`, story.published].filter(Boolean).join(' · ');
        for (const [tag, text] of [['h2', story.title], ['p', story.description], ['small', meta]]) {
          const child = document.createElement(tag);
          child.textContent = text;
          copy.append(child);
        }
        if (doneSet.has(story.slug)) {
          const doneBadge = document.createElement('span');
          doneBadge.className = 'progress-badge star-done-badge';
          doneBadge.textContent = '⭐ 已完成共讀';
          copy.append(doneBadge);
        } else {
          const progress = readProgress(story.slug);
          if (progress) {
            const badge = document.createElement('span');
            badge.className = 'progress-badge';
            badge.textContent = `上次讀到：${modeLabels[progress.mode]} 第 ${progress.page + 1} 頁`;
            copy.append(badge);
          }
        }
        card.append(cover, copy);
        catalog.append(card);
      }

      if (moreBox) {
        moreBox.textContent = '';
        if (filtered.length > toShow.length) {
          const remain = filtered.length - toShow.length;
          const loadBtn = document.createElement('button');
          loadBtn.type = 'button';
          loadBtn.className = 'btn-main';
          loadBtn.textContent = `載入更多故事（已顯示 ${toShow.length} / ${filtered.length} 篇）`;
          loadBtn.addEventListener?.('click', () => { visibleLimit += PAGE_SIZE; renderStories(); });
          const allBtn = document.createElement('button');
          allBtn.type = 'button';
          allBtn.className = 'btn-soft';
          allBtn.textContent = `一次展開剩餘 ${remain} 篇`;
          allBtn.addEventListener?.('click', () => { visibleLimit = filtered.length; renderStories(); });
          moreBox.append(loadBtn, allBtn);
          moreBox.hidden = false;
        } else {
          moreBox.hidden = true;
        }
      }

      if (!allStories.length) catalog.textContent = '故事準備中，請稍後再來。';
      else if (!filtered.length) catalog.textContent = '找不到符合條件的故事，請試試其他關鍵字、狀態或切換單元。';
    };

    if (controls && unitBar && allStories.length) {
      controls.hidden = false;
      const units = [...new Set(allStories.map(s => getUnitInfo(s).unit))]
        .sort((a, b) => (unitMeta[a]?.index ?? 99) - (unitMeta[b]?.index ?? 99));
      const makeChip = (value, label, group) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = value === activeUnit ? 'chip' : 'chip chip-quiet';
        btn.setAttribute?.('data-theme-group', String(group));
        if (_en()) btn.setAttribute?.('data-unit', value);
        btn.textContent = label;
        btn.setAttribute?.('aria-pressed', String(value === activeUnit));
        btn.addEventListener?.('click', () => {
          activeUnit = value;
          visibleLimit = PAGE_SIZE;
          setThemeGroup(group);
          renderChips();
          renderStories();
        });
        return btn;
      };
      const renderChips = () => {
        unitBar.textContent = '';
        // 第一行：全部故事 + 性格總覽
        const topRow = document.createElement('div');
        topRow.className = 'unit-row unit-row-top';
        topRow.append(makeChip('all', `全部故事（${allStories.length}）`, 1));
        if (units.includes('性格')) {
          const cCount = allStories.filter(s => getUnitInfo(s).unit === '性格').length;
          topRow.append(makeChip('性格', `性格 Character（${cCount}）`, 1));
        }
        unitBar.append(topRow);
        // 後續每三個單元一行（對應 10 組品格色系）
        const rest = units.filter(u => u !== '性格');
        for (let i = 0; i < rest.length; i += 3) {
          const row = document.createElement('div');
          row.className = 'unit-row unit-row-trio';
          for (const u of rest.slice(i, i + 3)) {
            const count = allStories.filter(s => getUnitInfo(s).unit === u).length;
            const info = unitMeta[u] || {en: '', group: 1};
            row.append(makeChip(u, `${u} ${info.en}（${count}）`, info.group));
          }
          unitBar.append(row);
        }
      };
      renderChips();
      renderStatusChips();
      searchInput?.addEventListener?.('input', event => { query = event.target.value || ''; visibleLimit = PAGE_SIZE; renderStories(); });
    }

    const starBox = document.getElementById?.('star-summary');
    const randomBtn = document.getElementById?.('random-story-btn');
    const passportModal = document.getElementById?.('passport-modal');

    const updateStarPill = () => {
      if (!starBox) return;
      const stars = readStars();
      const count = stars.completed.length;
      const streak = calcStreak(stars.dates);
      const rank = count >= 30 ? '🏆 家庭時光達人' : count >= 15 ? '🌻 故事探險家' : count >= 5 ? '🌿 品格小種子' : count >= 1 ? '🌱 萌芽讀者' : '✨ 開始集第一顆星星！';
      starBox.textContent = `⭐ 已共讀 ${count} / ${allStories.length} 篇 · 🔥 連續 ${streak} 天 · ${rank}（點看護照）`;
      starBox.hidden = false;
    };

    const renderPassport = (msg = '') => {
      if (!passportModal) return;
      const stars = readStars();
      const doneSet = new Set(stars.completed);
      const streak = calcStreak(stars.dates);
      const units = [...new Set(allStories.map(s => getUnitInfo(s).unit))]
        .sort((a, b) => (unitMeta[a]?.index ?? 99) - (unitMeta[b]?.index ?? 99));

      const unitRows = units.map(u => {
        const list = allStories.filter(s => getUnitInfo(s).unit === u);
        const doneCount = list.filter(s => doneSet.has(s.slug)).length;
        const pct = list.length ? Math.round((doneCount / list.length) * 100) : 0;
        const info = unitMeta[u] || {en: '', group: 1};
        const badge = doneCount === list.length && list.length > 0 ? '🏅' : doneCount > 0 ? '⭐' : '▫️';
        return `<button type="button" class="passport-unit" data-jump-unit="${escHtml(u)}" data-theme-group="${info.group}">
          <div class="passport-unit-top">
            <span class="passport-seal"${_en() ? ' data-no-i18n' : ''}>${escHtml(u)}</span>
            <strong>${info.en}</strong>
            <span>${badge} ${doneCount}/${list.length}</span>
          </div>
          <div class="passport-bar"><span style="width:${pct}%"></span></div>
        </button>`;
      }).join('');

      passportModal.innerHTML = `
        <div class="pwa-modal-head">
          <h2>🏅 30 品格集點護照</h2>
          <button type="button" class="pwa-close" id="passport-close" aria-label="關閉">✕</button>
        </div>
        ${_en()
          ? `<p class="pwa-desc" data-no-i18n>Collected <strong>${doneSet.size} / ${allStories.length}</strong> stars · <strong>${streak}</strong>-day streak. Tap any unit below to jump straight to its stories.</p>`
          : `<p class="pwa-desc">已累積 <strong>${doneSet.size} / ${allStories.length}</strong> 顆星星 · 連續共讀 <strong>${streak}</strong> 天。點擊任一單元可立即跳到該單元書架。</p>`}
        <div class="passport-grid">${unitRows}</div>
        <div class="pwa-section">
          <h3>💾 共讀紀錄備份與還原</h3>
          <p class="pwa-desc">換手機或清除瀏覽器快取前，可將整年的共讀星星、收藏與親子小記匯出成 JSON 備份檔。</p>
          <div class="pwa-actions">
            <button type="button" id="backup-export-btn" class="btn-main">⬇ 匯出備份檔 (.json)</button>
            <label class="btn-soft" style="cursor:pointer">⬆ 匯入備份檔<input id="backup-import-input" type="file" accept="application/json,.json" hidden></label>
          </div>
          ${msg ? `<p class="pwa-status">${msg}</p>` : ''}
        </div>`;

      passportModal.querySelector('#passport-close')?.addEventListener('click', () => passportModal.close());
      passportModal.querySelectorAll('[data-jump-unit]').forEach(btn => {
        btn.addEventListener('click', () => {
          const u = btn.dataset.jumpUnit;
          const info = unitMeta[u] || {group: 1};
          activeUnit = u;
          visibleLimit = PAGE_SIZE;
          setThemeGroup(info.group);
          passportModal.close();
          if (unitBar) {
            unitBar.querySelectorAll('button').forEach(b => {
              const pressed = _en() ? b.getAttribute('data-unit') === u : b.textContent.startsWith(`${u} `);
              b.className = pressed ? 'chip' : 'chip chip-quiet';
              b.setAttribute('aria-pressed', String(pressed));
            });
          }
          renderStories();
          catalog.scrollIntoView?.({behavior: 'smooth', block: 'start'});
        });
      });

      passportModal.querySelector('#backup-export-btn')?.addEventListener('click', () => {
        let payload;
        try { payload = {app: 'family-story-365', exportedAt: new Date().toISOString(), data: collectBackup(localStorage)}; }
        catch { renderPassport('⚠️ 無法讀取本機資料，備份未匯出。'); return; }
        const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `family-story-365-backup-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        renderPassport('✅ 備份檔已下載！請妥善保存。');
      });

      passportModal.querySelector('#backup-import-input')?.addEventListener('change', async e => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        try {
          const text = await file.text();
          const parsed = JSON.parse(text);
          if (parsed?.app !== 'family-story-365' || !parsed.data || typeof parsed.data !== 'object') {
            renderPassport('⚠️ 檔案格式不符，請選擇家庭時光365匯出的備份檔。');
            return;
          }
          const keys = Object.keys(parsed.data).filter(k => backupKey(k) && parsed.data[k] !== null && parsed.data[k] !== undefined);
          if (!keys.length) { renderPassport('⚠️ 備份檔沒有可還原的資料。'); return; }
          const conflicts = keys.filter(k => localStorage.getItem(k) !== null).length;
          if (!window.confirm(t('將還原 {count} 項資料，包含閱讀進度、探索筆記及其他共讀紀錄；其中 {conflicts} 項在本機已有資料。收藏與星星會合併。是否繼續？', {count: keys.length, conflicts}))) return;
          const useBackup = conflicts > 0 && window.confirm(t('衝突時要使用備份中的資料嗎？按「取消」保留本機資料。'));
          const merged = mergeBackup(localStorage, parsed.data, useBackup);
          for (const [k, v] of Object.entries(merged)) localStorage.setItem(k, JSON.stringify(v));
          updateStarPill();
          renderStatusChips();
          renderSpotlight();
          renderStories();
          renderPassport('🎉 備份已成功還原！您的星星、收藏與筆記都回來了。');
        } catch {
          renderPassport('⚠️ 讀取或儲存失敗，部分資料可能已還原；請檢查裝置空間與備份檔。');
        }
      });
    };

    updateStarPill();
    starBox?.addEventListener?.('click', () => {
      if (passportModal?.showModal) {
        renderPassport();
        passportModal.showModal();
      }
    });

    if (randomBtn && allStories.length) {
      randomBtn.hidden = false;
      randomBtn.addEventListener?.('click', () => {
        const doneSet = new Set(readStars().completed);
        const pool = allStories.filter(s => !doneSet.has(s.slug));
        const list = pool.length ? pool : allStories;
        const pick = list[Math.floor(Math.random() * list.length)];
        if (pick) location.href = `./story.html?s=${encodeURIComponent(pick.slug)}`;
      });
    }

    renderSpotlight();
    renderStories();
  } catch {
    catalog.textContent = '故事目錄暫時無法載入，請重新整理再試一次。';
  }
}
