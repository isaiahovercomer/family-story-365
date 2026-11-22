const catalog = document.querySelector('#catalog');
const controls = document.getElementById?.('catalog-controls');
const unitBar = document.getElementById?.('catalog-units');
const searchInput = document.getElementById?.('catalog-search');
const legacyHash = /^#(?:story(?:\/|$)|home$|library$)/;
const modeLabels = {toddler: '繪本共讀', theatre: '故事劇場', comic: '彩色漫畫', reader: '自主閱讀'};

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
    const response = await fetch('./stories/index.json');
    if (!response.ok) throw new Error('目錄載入失敗');
    const allStories = (await response.json()).sort((a, b) => a.order - b.order || b.published.localeCompare(a.published));
    let activeUnit = 'all';
    let query = '';

    const renderStories = () => {
      const normalized = query.trim().toLowerCase();
      const filtered = allStories.filter(story => {
        if (activeUnit !== 'all' && story.source?.unit !== activeUnit) return false;
        if (!normalized) return true;
        const haystack = [story.title, story.description, story.source?.unit, story.source?.dayLabel, story.slug]
          .filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(normalized);
      });
      catalog.textContent = '';
      for (const story of filtered) {
        const card = document.createElement('a');
        card.className = 'story-card';
        card.href = `./story.html?s=${encodeURIComponent(story.slug)}`;
        const cover = document.createElement('img');
        cover.className = 'catalog-cover';
        cover.src = `./stories/${story.slug}/${story.cover}`;
        cover.alt = ''; cover.loading = 'lazy';
        const copy = document.createElement('div');
        copy.className = 'story-card-copy';
        const meta = [story.source?.dayLabel, `適合 ${story.ages}`, story.published].filter(Boolean).join(' · ');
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
      const units = [...new Set(allStories.map(s => s.source?.unit).filter(Boolean))];
      const renderChips = () => {
        unitBar.textContent = '';
        for (const [value, label] of [['all', `全部故事（${allStories.length}）`], ...units.map(u => [u, `${u}單元`])]) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = value === activeUnit ? 'chip' : 'chip chip-quiet';
          btn.textContent = label;
          btn.setAttribute?.('aria-pressed', String(value === activeUnit));
          btn.addEventListener?.('click', () => { activeUnit = value; renderChips(); renderStories(); });
          unitBar.append(btn);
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
