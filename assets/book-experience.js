const root = document.querySelector('#exp-root');
const slug = new URLSearchParams(location.search).get('s') || 'george-and-father';
const basePath = `./stories/${slug}/`;

const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function annotate(text, zhuyin) {
  const sounds = zhuyin.trim().split(/\s+/);
  let i = 0;
  return [...text].map(ch => {
    const s = /\p{Script=Han}/u.test(ch) ? (sounds[i++] || '') : '';
    return s ? `<ruby>${esc(ch)}<rp>（</rp><rt>${esc(s)}</rt><rp>）</rp></ruby>` : esc(ch);
  }).join('');
}

// 每一幕的親子停頓提問與漫畫分格設計（以〈喬治與父親〉為示範）
const theatrePrompts = [
  '看看河邊的告示牌，釣魚可以釣到幾點鐘呢？',
  '哇！釣到一條大魚了，但是爸爸看手錶發現現在幾點了？',
  '如果是你第一次釣到這麼大的魚，而且沒人看到，你心裡會怎麼想？',
  '爸爸斬釘截鐵地說「神在看啊！」這句話帶給喬治什麼提醒？',
  '看著大魚游回河裏，喬治雖然捨不得，心裡卻學到了什麼？',
  '十多年後，小時候這件誠實的小事，怎麼影響了長大後的喬治？'
];
const comicMeta = [
  {span: 'span-7', zoom: 'wide', speaker: '旁白', caption: '第一格・河邊告示牌', sfx: '九點～四點'},
  {span: 'span-5', zoom: 'left', speaker: '爸爸看手錶', caption: '第二格・已經超過時間了！', sfx: '滴答 4:12'},
  {span: 'span-6', zoom: 'close', speaker: '喬治央求', caption: '第三格・又沒有人看到…', sfx: '拜託嘛！', thought: true},
  {span: 'span-6', zoom: 'wide', speaker: '爸爸堅定地說', caption: '第四格・神都知道', sfx: '神在看啊！'},
  {span: 'span-5', zoom: 'right', speaker: '放回河裏', caption: '第五格・遵守規定', sfx: '噗通——'},
  {span: 'span-7', zoom: 'wide', speaker: '十多年後的喬治律師', caption: '第六格・只說事實真相', sfx: '真誠一生'}
];

let data, manifest, activeMode = 'toddler', pageIdx = 0, showRuby = true;
let theatreAutoPause = true, activeClip = 0, currentAudio = null, pausedPromptText = '';

function stopAudio() {
  if (currentAudio) { currentAudio.pause(); currentAudio.currentTime = 0; currentAudio = null; }
}
function playAudio(file, onEnd) {
  stopAudio();
  currentAudio = new Audio(basePath + file);
  currentAudio.onended = () => { currentAudio = null; onEnd?.(); };
  currentAudio.play().catch(() => {});
}

function getTheatreSegments() {
  const pages = (manifest?.pages || []).filter(p => p.mode === 'theatre');
  let offset = 0;
  return pages.map((p, idx) => {
    const start = offset;
    const end = Number((offset + p.seconds).toFixed(3));
    offset = end;
    return {
      idx, start, end, seconds: p.seconds,
      title: data.versions.theatre.pages[idx]?.title || `第 ${idx + 1} 幕`,
      lines: data.versions.theatre.pages[idx]?.passages.map(id => data.passages[id].text) || []
    };
  });
}

function renderFlipbook(mode, turnDir = '') {
  const version = data.versions[mode];
  const isReader = mode === 'reader';
  const totalPages = isReader ? version.pages.length + 1 : version.pages.length; // 讀本最後多一頁「經文與親子對話」
  const safeIdx = Math.max(0, Math.min(pageIdx, totalPages - 1));
  pageIdx = safeIdx;
  const isReflection = isReader && safeIdx === version.pages.length;
  const page = isReflection ? null : version.pages[safeIdx];
  const audioFile = isReflection ? null : data.audio[mode][safeIdx];

  const leftContent = isReflection
    ? `<div class="unit-medallion" style="margin-bottom:16px"><span class="unit-char">${esc(data.story.source?.unit || '真')}</span><span class="unit-en">Genuine</span></div>
       <h3 style="margin:0 0 8px;color:var(--green);font-family:var(--font-display)">讀完故事，一起聊聊</h3>
       <p style="margin:0;text-align:center;color:#4f635b;max-width:300px;font-size:14px">${esc(data.story.verseRef)} · 親子品格時光</p>`
    : `${data.scenes[page.scene]}<span class="spread-page-num">第 ${safeIdx + 1} / ${totalPages} 頁（可左右滑動或按方向鍵翻頁）</span>`;

  const rightBody = isReflection
    ? `<div class="reflection-grid" style="grid-template-columns:1fr;margin-top:0">
         <div class="ref-card"><h4>📖 一句經文（${esc(data.story.verseRef)}）</h4><p>${esc(data.story.verse)}</p></div>
         <div class="ref-card"><h4>🙏 一起禱告</h4><p>${esc(data.story.prayer)}</p></div>
         <div class="ref-card"><h4>💬 ${esc(data.discussion.title)}</h4><p>${esc(data.discussion.question)}<br>${esc(data.discussion.activity)}</p></div>
       </div>`
    : `<div class="spread-text ${showRuby ? '' : 'hide-ruby'}">
         ${page.passages.map(id => {
           const p = data.passages[id];
           return `<p>${isReader ? annotate(p.text, p.zhuyin) : esc(p.text)}</p>`;
         }).join('')}
       </div>`;

  return `
    <section class="flipbook-stage" aria-label="${esc(version.label)}單頁翻書">
      <div id="book-spread" class="book-spread mode-${mode} ${turnDir ? 'turning-' + turnDir : ''}">
        <div class="spread-left">${leftContent}</div>
        <div class="spread-right">
          <div>
            <div class="spread-kicker">${esc(version.label)} · ${esc(version.age)}</div>
            <h2 class="spread-title">${isReflection ? '經文・禱告・親子對話' : esc(page.title)}</h2>
            ${rightBody}
          </div>
          <div class="book-controls">
            <button id="btn-prev" class="btn-soft" type="button" ${safeIdx === 0 ? 'disabled' : ''}>← 上一頁</button>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${audioFile ? `<button id="btn-read" class="btn-main" type="button">🔊 朗讀這一頁</button>` : ''}
              ${isReader && !isReflection ? `<button id="btn-ruby" class="btn-soft" type="button">${showRuby ? '隱藏注音' : '顯示注音'}</button>` : ''}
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
  const cur = segs[activeClip] || segs[0];
  return `
    <section class="theatre-box" aria-label="分段互動故事劇場">
      <div class="theatre-topbar">
        <div>
          <strong style="font-size:18px;color:var(--green);font-family:var(--font-display)">🎬 分段故事劇場（共 ${segs.length} 幕）</strong>
          <p style="margin:2px 0 0;font-size:13px;color:#5a6b64">點擊下方任一幕即可精準播放該片段；開啟「逐幕停頓」方便每幕播完與孩子互動討論。</p>
        </div>
        <div class="theatre-mode-toggle" role="group" aria-label="播放模式">
          <button id="seg-pause-on" class="${theatreAutoPause ? 'active' : ''}" type="button">逐幕停頓共讀</button>
          <button id="seg-pause-off" class="${!theatreAutoPause ? 'active' : ''}" type="button">一鏡到底連播</button>
        </div>
      </div>
      <div class="video-stage">
        <video id="chapter-video" controls playsinline preload="metadata" poster="${basePath}${data.media.poster}">
          <source src="${basePath}${data.media.video}" type="video/mp4">
          <track kind="subtitles" src="${basePath}${data.media.subtitles}" srclang="zh-TW" label="繁體中文" default>
        </video>
      </div>
      ${pausedPromptText ? `<div class="pause-prompt">
        <div><strong>💬 本幕停頓小提問（第 ${activeClip + 1} 幕結束）</strong><p>${esc(pausedPromptText)}</p></div>
        ${activeClip < segs.length - 1 ? `<button id="play-next-clip" class="btn-main" type="button">繼續播放第 ${activeClip + 2} 幕 →</button>` : `<span class="progress-badge" style="margin:0">🎉 故事播放完畢！</span>`}
      </div>` : ''}
      <div class="theatre-caption-bar"><strong>第 ${cur.idx + 1} 幕・${esc(cur.title)}：</strong>${esc(cur.lines.join(' '))}</div>
      <div class="filmstrip" role="list" aria-label="故事分幕膠捲">
        ${segs.map(s => `<button class="clip-card ${s.idx === activeClip ? 'active' : ''}" data-clip="${s.idx}" type="button">
          <span class="clip-num">第 ${s.idx + 1} 幕</span>
          <span class="clip-title">${esc(s.title)}</span>
          <span class="clip-time">${s.start.toFixed(1)}s – ${s.end.toFixed(1)}s</span>
        </button>`).join('')}
      </div>
    </section>`;
}

function renderComic() {
  const pages = data.versions.comic.pages;
  return `
    <section class="comic-sheet" aria-label="7-9 歲多格彩色漫畫">
      <div class="comic-sheet-head">
        <div>
          <strong style="font-size:22px;color:var(--green);font-family:var(--font-display)">💬 彩色分格漫畫（一頁完整看）</strong>
          <p style="margin:2px 0 0;font-size:13px;color:#5a6b64">點擊任一漫畫格即可單獨朗讀該格對話；每格搭配不同景別運鏡、旁白框與對話氣泡。</p>
        </div>
        <button id="comic-ruby-btn" class="btn-soft" type="button">${showRuby ? '隱藏注音' : '顯示注音'}</button>
      </div>
      <div class="comic-layout">
        ${pages.map((p, idx) => {
          const m = comicMeta[idx] || {span: 'span-6', zoom: 'wide', speaker: `第 ${idx + 1} 格`, caption: p.title, sfx: ''};
          return `<article class="c-panel ${m.span}" data-zoom="${m.zoom}" data-comic-play="${idx}" tabindex="0" role="button" aria-label="朗讀第 ${idx + 1} 格：${esc(p.title)}">
            <div class="c-art">
              ${data.scenes[p.scene]}
              <span class="c-caption">${esc(m.caption)}</span>
              ${m.sfx ? `<span class="c-sfx">${esc(m.sfx)}</span>` : ''}
            </div>
            <div class="c-bubble-wrap">
              <span class="c-speaker">🔊 ${esc(m.speaker)}（點擊朗讀）</span>
              <div class="c-bubble ${m.thought ? 'thought' : ''} ${showRuby ? '' : 'hide-ruby'}">
                ${p.passages.map(id => `<div>${annotate(data.passages[id].text, data.passages[id].zhuyin)}</div>`).join('')}
              </div>
            </div>
          </article>`;
        }).join('')}
      </div>
    </section>`;
}

function render(turnDir = '') {
  stopAudio();
  const modeCards = [
    ['toddler', '0–3 歲', '翻翻繪本', '單頁立體雙頁翻書'],
    ['theatre', '4–6 歲', '分段故事劇場', '6 幕膠捲・逐幕停頓提問'],
    ['comic', '7–9 歲', '分格彩色漫畫', '一頁 6 格・對話氣泡與狀聲詞'],
    ['reader', '10–12 歲', '翻書橋樑讀本', '單頁翻書・注音開關與思考卡']
  ];
  let body = '';
  if (activeMode === 'toddler' || activeMode === 'reader') body = renderFlipbook(activeMode, turnDir);
  else if (activeMode === 'theatre') body = renderTheatre();
  else body = renderComic();

  root.innerHTML = `
    <div class="exp-hero">
      <div class="exp-hero-left">
        <div class="unit-medallion"><span class="unit-char">${esc(data.story.source?.unit || '真')}</span><span class="unit-en">Genuine</span></div>
        <div>
          <p class="eyebrow" style="margin:0">${esc(data.story.sourceId)} · 新版四分齡架構示範原型</p>
          <h1>${esc(data.story.title)}</h1>
          <p>${esc(data.story.description)}</p>
        </div>
      </div>
    </div>
    <div class="mode-switcher" role="tablist" aria-label="選擇分齡體驗方式">
      ${modeCards.map(([id, age, label, desc]) => `
        <button class="mode-pill ${activeMode === id ? 'active' : ''}" data-mode="${id}" type="button" role="tab" aria-selected="${activeMode === id}">
          <small>${age}</small><strong>${label}</strong><span>${desc}</span>
        </button>`).join('')}
    </div>
    ${body}`;

  // Bind mode switcher
  root.querySelectorAll('[data-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      activeMode = btn.dataset.mode;
      pageIdx = 0;
      pausedPromptText = '';
      render();
    });
  });

  // Bind flipbook events (click + swipe)
  if (activeMode === 'toddler' || activeMode === 'reader') {
    const version = data.versions[activeMode];
    const total = activeMode === 'reader' ? version.pages.length + 1 : version.pages.length;
    root.querySelector('#btn-prev')?.addEventListener('click', () => { if (pageIdx > 0) { pageIdx--; render('prev'); } });
    root.querySelector('#btn-next')?.addEventListener('click', () => { if (pageIdx < total - 1) { pageIdx++; render('next'); } });
    root.querySelectorAll('[data-goto]').forEach(dot => dot.addEventListener('click', () => {
      const target = Number(dot.dataset.goto);
      const dir = target > pageIdx ? 'next' : 'prev';
      pageIdx = target;
      render(dir);
    }));
    root.querySelector('#btn-ruby')?.addEventListener('click', () => { showRuby = !showRuby; render(); });
    root.querySelector('#btn-read')?.addEventListener('click', () => {
      const file = data.audio[activeMode][pageIdx];
      if (file) playAudio(file);
    });
    const spread = root.querySelector('#book-spread');
    let touchStartX = 0;
    spread?.addEventListener('touchstart', e => { touchStartX = e.changedTouches[0].clientX; }, {passive: true});
    spread?.addEventListener('touchend', e => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (dx < -45 && pageIdx < total - 1) { pageIdx++; render('next'); }
      else if (dx > 45 && pageIdx > 0) { pageIdx--; render('prev'); }
    }, {passive: true});
  }

  // Bind segmented video theatre
  if (activeMode === 'theatre') {
    const segs = getTheatreSegments();
    const video = root.querySelector('#chapter-video');
    const playClip = idx => {
      activeClip = idx;
      pausedPromptText = '';
      render();
      const v = root.querySelector('#chapter-video');
      const seg = segs[idx];
      if (v && seg) {
        v.currentTime = seg.start;
        v.play().catch(() => {});
      }
    };
    root.querySelector('#seg-pause-on')?.addEventListener('click', () => { theatreAutoPause = true; render(); });
    root.querySelector('#seg-pause-off')?.addEventListener('click', () => { theatreAutoPause = false; pausedPromptText = ''; render(); });
    root.querySelectorAll('[data-clip]').forEach(btn => btn.addEventListener('click', () => playClip(Number(btn.dataset.clip))));
    root.querySelector('#play-next-clip')?.addEventListener('click', () => playClip(activeClip + 1));

    if (video) {
      video.addEventListener('timeupdate', () => {
        const t = video.currentTime;
        const seg = segs[activeClip];
        if (!seg) return;
        if (theatreAutoPause && t >= seg.end - 0.12 && !video.paused) {
          video.pause();
          pausedPromptText = theatrePrompts[activeClip] || '和孩子聊聊剛才看到的畫面吧！';
          render();
          const v2 = root.querySelector('#chapter-video');
          if (v2) v2.currentTime = seg.end;
        } else if (!theatreAutoPause) {
          const found = segs.findIndex(s => t >= s.start && t < s.end);
          if (found !== -1 && found !== activeClip) {
            activeClip = found;
            root.querySelectorAll('.clip-card').forEach((el, i) => el.classList.toggle('active', i === activeClip));
            const bar = root.querySelector('.theatre-caption-bar');
            if (bar) bar.innerHTML = `<strong>第 ${segs[activeClip].idx + 1} 幕・${esc(segs[activeClip].title)}：</strong>${esc(segs[activeClip].lines.join(' '))}`;
          }
        }
      });
    }
  }

  // Bind comic panels
  if (activeMode === 'comic') {
    root.querySelector('#comic-ruby-btn')?.addEventListener('click', () => { showRuby = !showRuby; render(); });
    root.querySelectorAll('[data-comic-play]').forEach(panel => {
      const trigger = () => {
        const idx = Number(panel.dataset.comicPlay);
        root.querySelectorAll('.c-panel').forEach(el => el.classList.remove('speaking'));
        panel.classList.add('speaking');
        playAudio(data.audio.comic[idx], () => panel.classList.remove('speaking'));
      };
      panel.addEventListener('click', trigger);
      panel.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); trigger(); } });
    });
  }
}

window.addEventListener('keydown', e => {
  if (activeMode !== 'toddler' && activeMode !== 'reader') return;
  const total = activeMode === 'reader' ? data.versions.reader.pages.length + 1 : data.versions.toddler.pages.length;
  if (e.key === 'ArrowRight' && pageIdx < total - 1) { pageIdx++; render('next'); }
  else if (e.key === 'ArrowLeft' && pageIdx > 0) { pageIdx--; render('prev'); }
});

try {
  const [sRes, mRes] = await Promise.all([fetch(`${basePath}story.json`), fetch(`${basePath}narration-assets.json`)]);
  if (!sRes.ok) throw new Error('找不到故事');
  data = await sRes.json();
  manifest = mRes.ok ? await mRes.json() : null;
  render();
} catch {
  root.innerHTML = '<section class="library-header"><h1>無法載入原型</h1><p><a href="./index.html">返回故事目錄</a></p></section>';
}
