// PWA 安裝、每日定時共讀提醒（含開啟通知教學）與首次進入明暗聚光燈教學
const REMINDER_KEY = 'family-story-365-reminder-v1';
const TOUR_KEY = 'family-story-365-tour-v1';

let deferredInstallPrompt = null;
let swRegistration = null;

// 1. 註冊 Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      swRegistration = reg;
    }).catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  document.querySelectorAll('[data-pwa-install]').forEach(btn => { btn.hidden = false; });
});

function loadReminder() {
  try {
    const raw = JSON.parse(localStorage.getItem(REMINDER_KEY) || '{}');
    return {
      enabled: Boolean(raw.enabled),
      time: typeof raw.time === 'string' && /^\d{2}:\d{2}$/.test(raw.time) ? raw.time : '20:30',
      lastDate: raw.lastDate || ''
    };
  } catch {
    return {enabled: false, time: '20:30', lastDate: ''};
  }
}

function saveReminder(state) {
  try { localStorage.setItem(REMINDER_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

function timeOptionsHTML(selected) {
  const opts = [];
  for (let h = 6; h <= 23; h++) {
    for (const m of [0, 30]) {
      const val = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      const period = h < 12 ? '上午' : (h < 18 ? '下午' : '晚上');
      const h12 = h === 0 ? 12 : (h > 12 ? h - 12 : h);
      const label = `${period} ${h12}:${String(m).padStart(2, '0')}（${val}）`;
      opts.push(`<option value="${val}" ${val === selected ? 'selected' : ''}>${label}</option>`);
    }
  }
  return opts.join('');
}

async function sendNotification(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const opts = {
    body,
    icon: './assets/icon-192.png',
    badge: './assets/icon-192.png',
    tag: 'family-story-365-daily'
  };
  try {
    const reg = swRegistration || await navigator.serviceWorker?.getRegistration?.();
    if (reg?.showNotification) {
      await reg.showNotification(title, opts);
      return true;
    }
    new Notification(title, opts);
    return true;
  } catch {
    return false;
  }
}

function downloadDailyICS(timeStr) {
  const [hh, mm] = timeStr.split(':');
  const now = new Date();
  const y = now.getFullYear();
  const mo = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FamilyStory365//DailyReminder//ZH',
    'BEGIN:VEVENT',
    `UID:family-story-365-daily@isaiahovercomer.github.io`,
    `DTSTART:${y}${mo}${d}T${hh}${mm}00`,
    `RRULE:FREQ=DAILY`,
    'SUMMARY:家庭時光365｜親子品格共讀時間',
    'DESCRIPTION:每天留一點時間給彼此，一起讀一篇《家庭時光365》故事吧！https://isaiahovercomer.github.io/family-story-365/',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:家庭時光365共讀時間到了！',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics], {type: 'text/calendar;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `family-story-365-daily-${hh}${mm}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// 2. 注入「每日提醒與安裝 App」互動彈窗
function ensureModal() {
  let modal = document.getElementById('pwa-reminder-modal');
  if (modal) return modal;
  const state = loadReminder();
  const permText = () => {
    if (!('Notification' in window)) return '此瀏覽器尚未啟用網頁通知（iPhone 請先「加入主畫面」後再從 App 開啟）。';
    if (Notification.permission === 'granted') return '✅ 通知權限已開啟！';
    if (Notification.permission === 'denied') return '⚠️ 通知權限目前被封鎖，請依下方教學手動開啟。';
    return '尚未授權通知，點選下方「開啟並儲存提醒」即可授權。';
  };

  modal = document.createElement('dialog');
  modal.id = 'pwa-reminder-modal';
  modal.className = 'pwa-modal';
  modal.setAttribute('aria-labelledby', 'pwa-modal-title');
  modal.innerHTML = `
    <div class="pwa-modal-head">
      <h2 id="pwa-modal-title">🔔 每日共讀提醒 &amp; 手機安裝</h2>
      <button type="button" class="pwa-close" aria-label="關閉">✕</button>
    </div>
    <div class="pwa-section">
      <h3>⏰ 設定每天提醒時間</h3>
      <label class="pwa-toggle">
        <input id="rem-enabled" type="checkbox" ${state.enabled ? 'checked' : ''}>
        <span>開啟每天家庭時光提醒</span>
      </label>
      <div class="pwa-time-row">
        <label for="rem-time">每天提醒時間：</label>
        <select id="rem-time">${timeOptionsHTML(state.time)}</select>
      </div>
      <p id="rem-status" class="pwa-status">${permText()}</p>
      <div class="pwa-actions">
        <button id="rem-save" type="button" class="btn-main">開啟並儲存提醒</button>
        <button id="rem-test" type="button" class="btn-soft">發送測試通知</button>
        <button id="rem-ics" type="button" class="btn-soft">📅 匯入手機行事曆（離線必響）</button>
      </div>
      <details class="pwa-guide" open>
        <summary>📖 如何開啟通知權限？（手機／電腦教學）</summary>
        <ul>
          <li><strong>iPhone / iPad（iOS 16.4 以上）</strong>：請先在 Safari 點底部「<strong>分享 ⬆️</strong>」→「<strong>加入主畫面</strong>」，再<strong>從桌面圖示打開 App</strong>，點「開啟並儲存提醒」並按「允許」。</li>
          <li><strong>Android（Chrome / Edge）</strong>：點網址列左側的「<strong>鎖頭／設定圖示</strong>」→「<strong>權限</strong>」→「<strong>通知</strong>」切換為「允許」。</li>
          <li><strong>電腦（Chrome / Edge / Safari）</strong>：點網址列左側圖示將「通知」改為「允許」，並確認系統未開啟勿擾模式。</li>
          <li><strong>貼心提示</strong>：若希望手機完全關閉網頁時也 100% 準時提醒，建議點上方「📅 匯入手機行事曆」，一次加入每日重複鬧鐘！</li>
        </ul>
      </details>
    </div>
    <div class="pwa-section">
      <h3>📱 安裝到手機主畫面（PWA）</h3>
      <p class="pwa-desc">安裝後就像一般 App 一樣全螢幕開啟，免輸入網址就能每天陪孩子讀故事。</p>
      <div class="pwa-actions">
        <button id="pwa-install-btn" type="button" class="btn-main">立即安裝到主畫面</button>
      </div>
      <p id="pwa-install-hint" class="pwa-status"></p>
    </div>
  `;
  document.body.append(modal);

  const statusEl = modal.querySelector('#rem-status');
  const installHint = modal.querySelector('#pwa-install-hint');

  modal.querySelector('.pwa-close').addEventListener('click', () => modal.close());
  modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

  modal.querySelector('#rem-save').addEventListener('click', async () => {
    const enabled = modal.querySelector('#rem-enabled').checked;
    const time = modal.querySelector('#rem-time').value;
    if (enabled && 'Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    const cur = loadReminder();
    saveReminder({enabled, time, lastDate: cur.lastDate});
    if (enabled && 'Notification' in window && Notification.permission === 'granted') {
      statusEl.textContent = `✅ 已儲存！每天 ${time} 將提醒您一起享受家庭時光。`;
    } else if (!enabled) {
      statusEl.textContent = '已關閉每日網頁提醒。';
    } else {
      statusEl.textContent = permText();
    }
  });

  modal.querySelector('#rem-test').addEventListener('click', async () => {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    const ok = await sendNotification('家庭時光365｜測試通知成功！', '太棒了！每天到了設定時間，我們就會這樣提醒您陪孩子共讀故事。');
    statusEl.textContent = ok ? '✅ 已發送測試通知，請查看您的系統通知列！' : permText();
  });

  modal.querySelector('#rem-ics').addEventListener('click', () => {
    const time = modal.querySelector('#rem-time').value;
    downloadDailyICS(time);
    statusEl.textContent = `📅 已下載每天 ${time} 的行事曆提醒檔（.ics），點開即可加入手機行事曆！`;
  });

  modal.querySelector('#pwa-install-btn').addEventListener('click', async () => {
    if (deferredInstallPrompt) {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      installHint.textContent = choice.outcome === 'accepted' ? '🎉 正在安裝到您的主畫面！' : '您已取消安裝，隨時可再點此按鈕。';
      deferredInstallPrompt = null;
    } else {
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      installHint.textContent = isIOS
        ? '🍎 iPhone／iPad 請點 Safari 下方的「分享 ⬆️」按鈕，再點選「加入主畫面」即可安裝！'
        : '📱 請點瀏覽器右上角選單（⋮）→ 選擇「安裝應用程式」或「加到主畫面」即可完成安裝！';
    }
  });

  return modal;
}

// 每 30 秒檢查是否到達設定的每日提醒時間
setInterval(() => {
  const state = loadReminder();
  if (!state.enabled) return;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm === state.time && state.lastDate !== today) {
    saveReminder({...state, lastDate: today});
    sendNotification('家庭時光365｜親子共讀時間到了！', '今天想讀哪一個品格故事呢？一起留點時間給彼此吧！');
  }
}, 30000);

// 3. 首次進入「明暗聚光燈使用教學」（Spotlight Onboarding Tour）
function startSpotlightTour() {
  document.getElementById('tour-layer')?.remove();
  const isCatalog = Boolean(document.getElementById('catalog'));
  const rawSteps = isCatalog ? [
    {
      selector: '#parent-guide-title',
      title: '家長共讀指南・先選陪伴方式',
      text: '首頁整理了四種分齡版本的呈現與陪伴建議。年齡只是參考：可依孩子的興趣與閱讀能力自由選擇，進入故事後也能隨時切換。'
    },
    {
      selector: '#catalog-units',
      title: '1. 三單元一組・明亮品格色系',
      text: '第 1 行是「全部 365 篇」與「性格總覽」，下面每三個單元排成同一行、共用專屬明亮色系！點選任一單元就會自動切換整頁主題色。'
    },
    {
      selector: '#catalog-search',
      title: '2. 快速搜尋想讀的故事',
      text: '可以直接輸入故事名稱、關鍵字或品格英文單詞（例如 Genuine、Exact、Calm），立刻找到想陪孩子讀的那一篇。'
    },
    {
      selector: '.story-card',
      title: '3. 點進故事・四種分齡陪讀',
      text: '每篇故事都內建「0–3 歲翻翻繪本」、「4–6 歲分段劇場」、「7–9 歲分格漫畫」與「10–12 歲翻書讀本」，注音貼心放在中文字下方！'
    },
    {
      selector: '#reminder-open',
      title: '4. 每日提醒 & 安裝到手機主畫面',
      text: '點這裡可設定每天幾點跳出親子共讀提醒（附開啟通知教學與行事曆下載），也能一鍵把網站安裝成手機主畫面 App！'
    }
  ] : [
    {
      selector: '.mode-switcher',
      title: '1. 四種分齡閱讀模式',
      text: '可隨時切換「翻翻繪本」、「分段故事劇場」、「分格彩色漫畫」與「翻書橋樑讀本」，手機左右滑動就能像真書一樣翻頁！'
    },
    {
      selector: '#reminder-open',
      title: '2. 每日提醒 & 安裝 App',
      text: '點這裡設定每天固定的家庭時光提醒，也能安裝到手機主畫面方便每天開啟。'
    }
  ];

  const steps = rawSteps.filter(s => document.querySelector(s.selector));
  if (!steps.length) return;

  const layer = document.createElement('div');
  layer.id = 'tour-layer';
  layer.className = 'tour-layer';
  layer.innerHTML = `
    <div class="tour-spotlight" id="tour-spot"></div>
    <div class="tour-card" id="tour-card" role="dialog" aria-modal="true" aria-label="使用教學">
      <div class="tour-step-badge" id="tour-badge"></div>
      <h3 id="tour-title"></h3>
      <p id="tour-text"></p>
      <div class="tour-footer">
        <button type="button" class="btn-soft" id="tour-skip">略過</button>
        <div class="tour-nav">
          <button type="button" class="btn-soft" id="tour-prev">上一步</button>
          <button type="button" class="btn-main" id="tour-next">下一步</button>
        </div>
      </div>
    </div>
  `;
  document.body.append(layer);

  let idx = 0;
  const spot = layer.querySelector('#tour-spot');
  const card = layer.querySelector('#tour-card');

  const finish = () => {
    try { localStorage.setItem(TOUR_KEY, 'done'); } catch { /* ignore */ }
    layer.remove();
  };

  const positionStep = () => {
    const step = steps[idx];
    const target = document.querySelector(step.selector);
    if (!target) return finish();
    target.scrollIntoView({behavior: 'smooth', block: 'center'});
    setTimeout(() => {
      const rect = target.getBoundingClientRect();
      const pad = 8;
      const top = Math.max(8, rect.top - pad);
      const left = Math.max(8, rect.left - pad);
      const width = Math.min(window.innerWidth - 16, rect.width + pad * 2);
      const height = Math.min(window.innerHeight - 16, rect.height + pad * 2);

      spot.style.top = `${top}px`;
      spot.style.left = `${left}px`;
      spot.style.width = `${width}px`;
      spot.style.height = `${height}px`;

      layer.querySelector('#tour-badge').textContent = `新手導覽 ${idx + 1} / ${steps.length}`;
      layer.querySelector('#tour-title').textContent = step.title;
      layer.querySelector('#tour-text').textContent = step.text;
      layer.querySelector('#tour-prev').disabled = idx === 0;
      layer.querySelector('#tour-next').textContent = idx === steps.length - 1 ? '開始閱讀！' : '下一步 →';

      const cardH = card.offsetHeight || 200;
      const placeBelow = top + height + 14 + cardH < window.innerHeight;
      card.style.top = placeBelow ? `${top + height + 14}px` : `${Math.max(12, top - cardH - 14)}px`;
      card.style.left = `${Math.max(12, Math.min(window.innerWidth - card.offsetWidth - 12, left))}px`;
    }, 260);
  };

  layer.querySelector('#tour-skip').addEventListener('click', finish);
  layer.querySelector('#tour-prev').addEventListener('click', () => { if (idx > 0) { idx--; positionStep(); } });
  layer.querySelector('#tour-next').addEventListener('click', () => {
    if (idx < steps.length - 1) { idx++; positionStep(); }
    else finish();
  });
  window.addEventListener('resize', positionStep, {passive: true});
  positionStep();
}

// 4. 綁定頁首按鈕與首次自動教學
function initUI() {
  document.getElementById('reminder-open')?.addEventListener('click', () => {
    ensureModal().showModal();
  });
  document.getElementById('tour-open')?.addEventListener('click', () => {
    startSpotlightTour();
  });

  // 第一次進入網站時自動啟動明暗聚光燈教學（待目錄載入後）
  try {
    if (!localStorage.getItem(TOUR_KEY)) {
      setTimeout(() => {
        if (!localStorage.getItem(TOUR_KEY)) startSpotlightTour();
      }, 900);
    }
  } catch { /* ignore */ }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initUI);
else initUI();
