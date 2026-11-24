const catalog = document.querySelector('#catalog');
const controls = document.getElementById?.('catalog-controls');
const unitBar = document.getElementById?.('catalog-units');
const searchInput = document.getElementById?.('catalog-search');
const legacyHash = /^#(?:story(?:\/|$)|home$|library$)/;
const modeLabels = {toddler: '繪本共讀', theatre: '故事劇場', comic: '彩色漫畫', reader: '自主閱讀'};

// 00性格 + 30 品格單元對應英文單詞與「每三個一組」色系編號（1–10）
const unitMeta = {
  性格: {en: 'Character', group: 1, index: 0},
  真: {en: 'Genuine', group: 1, index: 1}, 準: {en: 'Exact', group: 1, index: 2}, 緊: {en: 'Strict', group: 1, index: 3},
  勤: {en: 'Diligent', group: 2, index: 4}, 大: {en: 'Broad', group: 2, index: 5}, 細: {en: 'Fine', group: 2, index: 6},
  穩: {en: 'Stable', group: 3, index: 7}, 忍: {en: 'Patient', group: 3, index: 8}, 深: {en: 'Deep', group: 3, index: 9},
  純: {en: 'Pure', group: 4, index: 10}, 正: {en: 'Right', group: 4, index: 11}, 靜: {en: 'Calm', group: 4, index: 12},
  專: {en: 'Focused', group: 5, index: 13}, 公: {en: 'Fair', group: 5, index: 14}, 敞: {en: 'Open', group: 5, index: 15},
  親: {en: 'Affectionate', group: 6, index: 16}, 熱: {en: 'Warm', group: 6, index: 17}, 就: {en: 'Approachable', group: 6, index: 18},
  剛: {en: 'Strong', group: 7, index: 19}, 柔: {en: 'Gentle', group: 7, index: 20}, 順: {en: 'Submissive', group: 7, index: 21},
  苦: {en: 'Enduring', group: 8, index: 22}, 低: {en: 'Lowly', group: 8, index: 23}, 貧: {en: 'Poor', group: 8, index: 24},
  恆: {en: 'Constant', group: 9, index: 25}, 難: {en: 'Difficult', group: 9, index: 26}, 壓: {en: 'Pressured', group: 9, index: 27},
  明: {en: 'Clear', group: 10, index: 28}, 厚: {en: 'Generous', group: 10, index: 29}, 重: {en: 'Weighty', group: 10, index: 30}
};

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
    const response = await fetch('./stories/index.json', {cache: 'no-cache'});
    if (!response.ok) throw new Error('目錄載入失敗');
    const allStories = (await response.json()).sort((a, b) => a.order - b.order || b.published.localeCompare(a.published));
    let activeUnit = 'all';
    let query = '';

    const renderStories = () => {
      const normalized = query.trim().toLowerCase();
      const filtered = allStories.filter(story => {
        const info = getUnitInfo(story);
        if (activeUnit !== 'all' && info.unit !== activeUnit) return false;
        if (!normalized) return true;
        const haystack = [story.title, story.description, info.unit, info.en, story.source?.dayLabel, story.slug]
          .filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(normalized);
      });
      catalog.textContent = '';
      for (const story of filtered) {
        const info = getUnitInfo(story);
        const card = document.createElement('a');
        card.className = 'story-card';
        card.setAttribute?.('data-theme-group', String(info.group));
        card.href = `./story.html?s=${encodeURIComponent(story.slug)}`;
        const cover = document.createElement('img');
        cover.className = 'catalog-cover';
        cover.src = `./stories/${story.slug}/${story.cover}`;
        cover.alt = ''; cover.loading = 'lazy';
        const copy = document.createElement('div');
        copy.className = 'story-card-copy';

        const unitTag = document.createElement('div');
        unitTag.className = 'card-unit-tag';
        const seal = document.createElement('span');
        seal.className = 'unit-seal-sm';
        seal.textContent = info.unit;
        const enWord = document.createElement('span');
        enWord.className = 'unit-en-sm';
        enWord.textContent = info.en;
        const dayText = document.createElement('span');
        dayText.className = 'unit-day-sm';
        dayText.textContent = story.source?.dayLabel || '';
        unitTag.append(seal, enWord, dayText);
        copy.append(unitTag);

        const meta = [`適合 ${story.ages}`, story.published].filter(Boolean).join(' · ');
        for (const [tag, text] of [['h2', story.title], ['p', story.description], ['small', meta]]) {
          const child = document.createElement(tag);
          child.textContent = text;
          copy.append(child);
        }
        const progress = readProgress(story.slug);
        if (progress) {
          const badge = document.createElement('span');
          badge.className = 'progress-badge';
          badge.textContent = `上次讀到：${modeLabels[progress.mode]} 第 ${progress.page + 1} 頁`;
          copy.append(badge);
        }
        card.append(cover, copy);
        catalog.append(card);
      }
      if (!allStories.length) catalog.textContent = '故事準備中，請稍後再來。';
      else if (!filtered.length) catalog.textContent = '找不到符合條件的故事，請試試其他關鍵字或切換單元。';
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
        btn.textContent = label;
        btn.setAttribute?.('aria-pressed', String(value === activeUnit));
        btn.addEventListener?.('click', () => {
          activeUnit = value;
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
      searchInput?.addEventListener?.('input', event => { query = event.target.value || ''; renderStories(); });
    }

    renderStories();
  } catch {
    catalog.textContent = '故事目錄暫時無法載入，請重新整理再試一次。';
  }
}
