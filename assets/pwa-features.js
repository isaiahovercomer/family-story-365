import {ready, isEn, t} from './i18n.js';
await ready;

// PWA 安裝、每日定時共讀提醒（含開啟通知教學）與首次進入明暗聚光燈教學
const _en = () => typeof isEn === 'function' && isEn();
const _t = (s, v) => (_en() && typeof t === 'function' ? t(s, v) : s);
const REMINDER_KEY = 'family-story-365-reminder-v1';
const TOUR_KEY = 'family-story-365-tour-v2-' + (location.pathname.endsWith('story') || /(?:story|book)\.html$/.test(location.pathname) ? 'reader' : 'catalog');

let deferredInstallPrompt = null;
let swRegistration = null;

// 1. 註冊 Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      swRegistration = reg;
      reg.update().catch(() => {});
    }).catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  document.querySelectorAll('[data-pwa-install]').forEach(btn => { btn.hidden = false; });
});

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
function installInstructions() {
  if (isStandalone()) return '目前已從主畫面 App 開啟，可以直接開始閱讀。';
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) return 'iPhone／iPad：用 Safari 開啟本網站，點「分享」，再選「加入主畫面」。若有「作為網頁 App 開啟」選項，請保持開啟。';
  if (/Android/i.test(ua)) return 'Android：用 Chrome 開啟本網站，點選單 ⋮，再選「加入主畫面」或「安裝應用程式」。若在 LINE 等 App 內瀏覽，請先改用 Chrome 開啟。';
  return '電腦：在 Chrome／Edge 使用網址列的安裝圖示或瀏覽器選單。Mac Safari 可從「檔案」選擇「加入 Dock」。選項名稱依瀏覽器版本略有不同。';
}
function refreshInstallButtons() {
  document.querySelectorAll('[data-pwa-install]').forEach(btn => { btn.hidden = false; btn.textContent = isStandalone() ? '已在 App 中' : '加入主畫面'; });
}
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  refreshInstallButtons();
  const status = document.getElementById('install-status');
  if (status) status.textContent = '已完成安裝，下次可以從主畫面開啟。';
  const action = document.getElementById('install-confirm');
  if (action) action.hidden = true;
});
function showInstallDialog() {
  let dialog = document.getElementById('install-dialog');
  if (!dialog) {
    dialog = document.createElement('dialog');
    dialog.id = 'install-dialog'; dialog.className = 'pwa-modal';
    dialog.setAttribute('aria-labelledby', 'install-title');
    dialog.innerHTML = `<button type="button" class="pwa-close" aria-label="關閉安裝說明">×</button>
      <img class="install-icon" src="./assets/app-icon-v2-192.png" width="80" height="80" alt="">
      <h2 id="install-title">把家庭時光放進主畫面</h2>
      <p>每天點一下圖示，就能回來陪孩子讀故事。</p>
      <p id="install-status" class="pwa-status" role="status"></p>
      <button id="install-confirm" class="btn-main" type="button">安裝家庭時光365</button>
      <p class="install-note">想離線讀故事？進入故事後，先點「離線保存本篇」。安裝 App 不會自動下載全部 365 篇。</p>`;
    document.body.append(dialog);
    dialog.querySelector('.pwa-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => { if (e.target === dialog) { const r=dialog.getBoundingClientRect(); if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) dialog.close(); } });
    dialog.querySelector('#install-confirm').addEventListener('click', async () => {
      const event = deferredInstallPrompt;
      if (!event) return;
      deferredInstallPrompt = null;
      const btn = dialog.querySelector('#install-confirm'); btn.disabled = true;
      try {
        await event.prompt(); const choice = await event.userChoice;
        dialog.querySelector('#install-status').textContent = choice.outcome === 'accepted' ? '已接受安裝，請依系統提示完成。' : '已取消安裝；需要時可再從瀏覽器選單加入主畫面。';
      } catch { dialog.querySelector('#install-status').textContent = installInstructions(); }
      finally { btn.disabled = false; btn.hidden = true; }
    });
  }
  dialog.querySelector('#install-status').textContent = installInstructions();
  dialog.querySelector('#install-confirm').hidden = !deferredInstallPrompt || isStandalone();
  dialog.showModal();
}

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
    icon: './assets/app-icon-v2-192.png',
    badge: './assets/app-icon-v2-192.png',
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
  const ics = (_en() ? [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FamilyStory365//DailyReminder//EN',
    'BEGIN:VEVENT',
    `UID:family-story-365-daily@isaiahovercomer.github.io`,
    `DTSTART:${y}${mo}${d}T${hh}${mm}00`,
    `RRULE:FREQ=DAILY`,
    'SUMMARY:Family Time 365 | Daily Family Story Time',
    'DESCRIPTION:Make a little time for each other every day — read a story together on Family Time 365! https://familytime365.pages.dev/',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time for Family Time 365!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ] : [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//FamilyStory365//DailyReminder//ZH',
    'BEGIN:VEVENT',
    `UID:family-story-365-daily@isaiahovercomer.github.io`,
    `DTSTART:${y}${mo}${d}T${hh}${mm}00`,
    `RRULE:FREQ=DAILY`,
    'SUMMARY:家庭時光365｜親子品格共讀時間',
    'DESCRIPTION:每天留一點時間給彼此，一起讀一篇《家庭時光365》故事吧！https://familytime365.pages.dev/',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:家庭時光365共讀時間到了！',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ]).join('\r\n');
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
      <p class="pwa-desc">網頁提醒需要頁面持續運作，背景暫停或錯過時間可能無法發送。關閉網頁後需要提醒，請加入手機行事曆並開啟通知。</p>
      <p id="rem-status" class="pwa-status">${permText()}</p>
      <div class="pwa-actions">
        <button id="rem-save" type="button" class="btn-main">開啟並儲存提醒</button>
        <button id="rem-test" type="button" class="btn-soft">發送測試通知</button>
        <button id="rem-ics" type="button" class="btn-soft">📅 加入手機行事曆</button>
      </div>
      <details class="pwa-guide" open>
        <summary>📖 如何開啟通知權限？（手機／電腦教學）</summary>
        ${_en() ? `<ul data-no-i18n>
          <li><strong>iPhone / iPad (iOS 16.4+)</strong>: In Safari, tap <strong>Share ⬆️</strong> → <strong>Add to Home Screen</strong>, then <strong>open the app from your Home Screen</strong>, tap "Enable &amp; Save Reminder", and tap "Allow".</li>
          <li><strong>Android (Chrome / Edge)</strong>: Tap the <strong>lock / site settings icon</strong> in the address bar → <strong>Permissions</strong> → set <strong>Notifications</strong> to "Allow".</li>
          <li><strong>Computer (Chrome / Edge / Safari)</strong>: Click the icon beside the address bar, set "Notifications" to "Allow", and check that Do Not Disturb is off.</li>
          <li><strong>Helpful Tip</strong>: Want reminders even after the page is closed? Tap <strong>📅 Add to Calendar</strong> above and make sure calendar notifications are on.</li>
        </ul>` : `<ul>
          <li><strong>iPhone / iPad（iOS 16.4 以上）</strong>：請先在 Safari 點底部「<strong>分享 ⬆️</strong>」→「<strong>加入主畫面</strong>」，再<strong>從桌面圖示打開 App</strong>，點「開啟並儲存提醒」並按「允許」。</li>
          <li><strong>Android（Chrome / Edge）</strong>：點網址列左側的「<strong>鎖頭／設定圖示</strong>」→「<strong>權限</strong>」→「<strong>通知</strong>」切換為「允許」。</li>
          <li><strong>電腦（Chrome / Edge / Safari）</strong>：點網址列左側圖示將「通知」改為「允許」，並確認系統未開啟勿擾模式。</li>
          <li><strong>貼心提示</strong>：若希望關閉網頁後也能收到提醒，建議點上方「📅 加入手機行事曆」，並確認行事曆通知已開啟。</li>
        </ul>`}
      </details>
    </div>
    <div class="pwa-section">
      <h3>📱 安裝到手機主畫面（PWA）</h3>
      <p class="pwa-desc">安裝後就像一般 App 一樣全螢幕開啟，免輸入網址就能每天陪孩子讀故事。</p>
      <div class="pwa-actions">
        <button id="pwa-install-btn" type="button" class="btn-soft">立即安裝到主畫面</button>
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
      statusEl.textContent = `✅ 已儲存！已設定 ${time} 的網頁提醒；頁面須持續運作，關閉網頁請使用行事曆。`;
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
    const ok = await sendNotification(_t('家庭時光365｜測試通知成功！'), _t('網頁運作時會嘗試在設定時間提醒您陪孩子共讀故事。'));
    statusEl.textContent = ok ? '✅ 已發送測試通知，請查看您的系統通知列！' : '⚠️ 測試通知未能發送，請檢查通知權限與系統設定。';
  });

  modal.querySelector('#rem-ics').addEventListener('click', () => {
    const time = modal.querySelector('#rem-time').value;
    downloadDailyICS(time);
    statusEl.textContent = `📅 已下載每天 ${time} 的行事曆提醒檔（.ics），點開即可加入手機行事曆！`;
  });

  modal.querySelector('#pwa-install-btn').addEventListener('click', () => { modal.close(); showInstallDialog(); });

  return modal;
}

// 每 30 秒檢查是否到達設定的每日提醒時間
setInterval(async () => {
  const state = loadReminder();
  if (!state.enabled) return;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm === state.time && state.lastDate !== today) {
    const sent = await sendNotification(_t('家庭時光365｜親子共讀時間到了！'), _t('今天想讀哪一個品格故事呢？一起留點時間給彼此吧！'));
    if (sent) saveReminder({...loadReminder(), lastDate: today});
  }
}, 30000);

// 3. 首次進入「明暗聚光燈使用教學」（Spotlight Onboarding Tour）
let activeTourCleanup = null;
function startSpotlightTour() {
  activeTourCleanup?.();
  document.getElementById('tour-layer')?.remove();
  const isCatalog = Boolean(document.getElementById('catalog'));
  const rawSteps = isCatalog ? [
    {selector:'#parent-guide-title', title:'同一個故事，四種陪伴', text:'先看看分齡介紹，再依孩子的興趣與閱讀能力選擇。年齡只是參考，進入故事後也能隨時切換。'},
    {selector:'#catalog-search', title:'找一本今天想讀的故事', text:'輸入故事名稱或關鍵字，也可以使用單元分類挑選品格主題。'},
    {selector:'.story-card', title:'從故事封面開始', text:'點進故事後，可選繪本、劇場、漫畫或文字讀本。插畫正在分批更新為 D 蠟筆風格。'},
    {selector:'#install-open', title:'放進手機主畫面', text:'點「加入主畫面」查看適合這台裝置的安裝方式。安裝後每天點圖示，就能回來共讀。'},
    {selector:'#reminder-open', title:'留下每天的家庭時光', text:'網頁提醒需要網站保持開啟；若希望關閉網站後也能提醒，請下載並加入每日行事曆。'}
  ] : [
    {selector:'.mode-switcher', title:'選擇孩子喜歡的閱讀方式', text:'繪本適合一起看圖，劇場搭配分段朗讀，漫畫可以逐格閱讀，讀本以文字為主。版本可自由切換。'},
    {selector:'.parent-settings summary, .prefs-bar', title:'調整舒服的閱讀設定', text:'家長可以調整字級、語速、注音、明暗閱讀主題與睡前定時。繪本版先展開「家長設定」。'},
    {selector:'#btn-read, #stage-play-btn, .comic-controls', title:'按自己的步調讀', text:'可逐頁聽朗讀，再手動翻頁；漫畫可切換單格或整頁。暫停時留點時間，讓孩子說說看見了甚麼。'},
    {selector:'.faith-route', title:'故事之後，讀經與禱告', text:'四種版本都有醒目的經文禱告區，可分別朗讀，也可在故事播完後接續朗讀。這段使用裝置本機中文語音。10–12 歲版另有情境插畫與四種探索筆記。'},
    {selector:'#offline-story-btn', title:'出門前先存好這篇', text:'點「離線保存本篇」，等待保存完成後，即可在沒有網路時閱讀已保存的內容。'},
    {selector:'#install-open', title:'每天從主畫面回來', text:'加入主畫面後，可以像 App 一樣開啟。右上方的「教學」隨時都能重新播放這份說明。'}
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
  const previousFocus = document.activeElement;
  document.body.append(layer);

  let idx = 0;
  const spot = layer.querySelector('#tour-spot');
  const card = layer.querySelector('#tour-card');

  let positionTimer;
  const onKey = event => {
    if (event.key === 'Escape') { event.preventDefault(); finish(); }
    if (event.key === 'Tab') {
      const buttons = [...card.querySelectorAll('button:not(:disabled)')];
      const first = buttons[0], last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  };
  const finish = () => {
    try { localStorage.setItem(TOUR_KEY, 'done'); } catch { /* ignore */ }
    clearTimeout(positionTimer);
    window.removeEventListener('resize', positionStep);
    window.removeEventListener('scroll', reposition);
    document.removeEventListener('keydown', onKey);
    layer.remove();
    activeTourCleanup = null;
    previousFocus?.focus();
  };

  const positionStep = () => {
    const step = steps[idx];
    const target = document.querySelector(step.selector);
    if (!target) return finish();
    target.scrollIntoView({behavior: 'instant', block: 'center'});
    clearTimeout(positionTimer);
    positionTimer = setTimeout(() => {
      if (!layer.isConnected) return;
      const rect = target.getBoundingClientRect();
      const pad = 8;
      const top = Math.max(8, rect.top - pad);
      const left = Math.max(8, rect.left - pad);
      const width = Math.min(window.innerWidth - 16, rect.width + pad * 2);
      const height = Math.max(0, Math.min(window.innerHeight - top - 8, rect.bottom + pad - top));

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
      card.style.top = `${Math.max(12, Math.min(window.innerHeight - cardH - 12, placeBelow ? top + height + 14 : top - cardH - 14))}px`;
      card.style.left = `${Math.max(12, Math.min(window.innerWidth - card.offsetWidth - 12, left))}px`;
    }, 60);
  };

  activeTourCleanup = finish;
  layer.querySelector('#tour-skip').addEventListener('click', finish);
  layer.querySelector('#tour-prev').addEventListener('click', () => { if (idx > 0) { idx--; positionStep(); } });
  layer.querySelector('#tour-next').addEventListener('click', () => {
    if (idx < steps.length - 1) { idx++; positionStep(); }
    else finish();
  });
  const reposition = () => { clearTimeout(positionTimer); positionTimer = setTimeout(positionStep, 80); };
  window.addEventListener('resize', positionStep, {passive: true});
  document.addEventListener('keydown', onKey);
  layer.querySelector('#tour-next').focus({preventScroll:true});
  positionStep();
}

// 4. 綁定頁首按鈕與首次自動教學
function initUI() {
  refreshInstallButtons();
  document.getElementById('install-open')?.addEventListener('click', showInstallDialog);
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

