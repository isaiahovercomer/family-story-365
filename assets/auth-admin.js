// Family Time 365 — Account, Google/LINE Bidirectional Linking, Usage Tracking & Admin Console

const LANG_KEY = 'family-story-365-lang';

const COPY = {
  zh: {
    signIn: '登入',
    account: '帳號',
    admin: '管理後台',
    accountTitle: '帳號與連結設定',
    close: '關閉',
    freeReadingNote: '所有故事皆可免費閱讀，無須登入。登入後可跨裝置綁定 Google 與 LINE 帳號並保留使用紀錄。',
    signInGoogle: '使用 Google 帳號登入',
    signInLine: '使用 LINE 帳號登入',
    noProviderConfigured: '目前尚未啟用登入服務，您仍可自由閱讀所有故事。',
    lineInAppWarn: '偵測到您正在使用 LINE 內建瀏覽器，Google 登入可能會被阻擋。請先改用 Safari／Chrome 開啟，或直接使用 LINE 帳號登入。',
    linkedAccountsTitle: '帳號綁定狀態（Google ↔ LINE）',
    linkedAccountsHint: '可同時綁定 Google 與 LINE，未來無論用哪一種方式登入，皆為同一位使用者。',
    connected: '已綁定',
    notConnected: '未綁定',
    linkGoogle: '綁定 Google',
    linkLine: '綁定 LINE',
    unlink: '解除綁定',
    unlinkConfirm: '確定要解除此登入方式的綁定嗎？',
    needTwoToUnlink: '至少需保留一種登入方式',
    signOut: '登出',
    signedOut: '已登出帳號。',
    noticeLinked: '帳號綁定成功！之後可直接藉著 Google 或 LINE 登入。',
    noticeMerged: '帳號已自動合併！原先兩邊的使用紀錄皆已完整保留。',
    errorRevoked: '此帳號目前已被停權，如有疑問請聯繫網站管理員。',
    errorGeneric: '登入或綁定未完成，請稍後再試。',
    errorConflict: '此帳號已被其他使用者綁定，無法重複綁定。',
    errorCancelled: '已取消登入授權。',
    loginCount: '登入次數',
    adminTitle: '管理後台',
    totalUsers: '總使用者',
    activeUsers: '啟用中',
    revokedUsers: '已停權',
    linkedUsers: '雙重綁定',
    totalEvents: '總使用紀錄',
    events24h: '近 24 小時',
    events7d: '近 7 天',
    searchPlaceholder: '搜尋姓名、Email、ID…',
    statusAll: '全部狀態',
    statusActive: '啟用中',
    statusRevoked: '已停權',
    providerAll: '全部登入方式',
    providerGoogle: 'Google',
    providerLine: 'LINE',
    providerBoth: '雙重綁定（Google + LINE）',
    refresh: '重新整理',
    showingRange: '顯示第 {from}–{to} 位，共 {total} 位使用者',
    noUsersFound: '找不到符合條件的使用者。',
    prevPage: '上一頁',
    nextPage: '下一頁',
    loadMore: '載入更多',
    pageInfo: '第 {page} / {totalPages} 頁',
    eventsCount: '{n} 筆紀錄',
    backToUsers: '← 返回使用者列表',
    revokeBtn: '停權',
    restoreBtn: '恢復權限',
    deleteBtn: '刪除帳號',
    revokePrompt: '請輸入停權原因（可留空）：',
    deleteConfirm: '確定要永久刪除此使用者及其所有使用紀錄嗎？此操作無法復原。',
    protectedSelf: '管理員本人受保護',
    protectedOwner: '網站擁有者受保護',
    activityTitle: '使用紀錄時間軸',
    allTypes: '全部事件',
    noEvents: '目前尚無使用紀錄。',
    loading: '載入中…',
    loadError: '載入失敗，請重試。',
    ownerBadge: '擁有者',
    adminBadge: '管理員',
    revokedReason: '停權原因：',
  },
  'zh-Hans': {
    signIn: '登录',
    account: '账号',
    admin: '管理后台',
    accountTitle: '账号与绑定设置',
    close: '关闭',
    freeReadingNote: '所有故事均可免费阅读，无需登录。登录后可跨设备绑定 Google 与 LINE 账号并保留使用记录。',
    signInGoogle: '使用 Google 账号登录',
    signInLine: '使用 LINE 账号登录',
    noProviderConfigured: '目前尚未启用登录服务，您仍可自由阅读所有故事。',
    lineInAppWarn: '检测到您正在使用 LINE 内置浏览器，Google 登录可能会被拦截。请改用 Safari／Chrome 打开，或直接使用 LINE 账号登录。',
    linkedAccountsTitle: '账号绑定状态（Google ↔ LINE）',
    linkedAccountsHint: '可同时绑定 Google 与 LINE，之后无论使用哪种方式登录，皆为同一位用户。',
    connected: '已绑定',
    notConnected: '未绑定',
    linkGoogle: '绑定 Google',
    linkLine: '绑定 LINE',
    unlink: '解除绑定',
    unlinkConfirm: '确定要解除此登录方式的绑定吗？',
    needTwoToUnlink: '至少需保留一种登录方式',
    signOut: '退出登录',
    signedOut: '已退出登录。',
    noticeLinked: '账号绑定成功！之后可直接藉著 Google 或 LINE 登录。',
    noticeMerged: '账号已自动合并！原先两边的使用记录均已完整保留。',
    errorRevoked: '此账号目前已被停权，如有疑问请联系网站管理员。',
    errorGeneric: '登录或绑定未完成，请稍后再试。',
    errorConflict: '此账号已被其他用户绑定，无法重复绑定。',
    errorCancelled: '已取消登录授权。',
    loginCount: '登录次数',
    adminTitle: '管理后台',
    totalUsers: '总用户',
    activeUsers: '启用中',
    revokedUsers: '已停权',
    linkedUsers: '双重绑定',
    totalEvents: '总使用记录',
    events24h: '近 24 小时',
    events7d: '近 7 天',
    searchPlaceholder: '搜索姓名、Email、ID…',
    statusAll: '全部状态',
    statusActive: '启用中',
    statusRevoked: '已停权',
    providerAll: '全部登录方式',
    providerGoogle: 'Google',
    providerLine: 'LINE',
    providerBoth: '双重绑定（Google + LINE）',
    refresh: '刷新',
    showingRange: '显示第 {from}–{to} 位，共 {total} 位用户',
    noUsersFound: '找不到符合条件的用户。',
    prevPage: '上一页',
    nextPage: '下一页',
    loadMore: '加载更多',
    pageInfo: '第 {page} / {totalPages} 页',
    eventsCount: '{n} 条记录',
    backToUsers: '← 返回用户列表',
    revokeBtn: '停权',
    restoreBtn: '恢复权限',
    deleteBtn: '删除账号',
    revokePrompt: '请输入停权原因（可留空）：',
    deleteConfirm: '确定要永久删除此用户及其所有使用记录吗？此操作无法撤销。',
    protectedSelf: '管理员本人受保护',
    protectedOwner: '网站拥有者受保护',
    activityTitle: '使用记录时间轴',
    allTypes: '全部事件',
    noEvents: '目前尚无使用记录。',
    loading: '加载中…',
    loadError: '加载失败，请重试。',
    ownerBadge: '拥有者',
    adminBadge: '管理员',
    revokedReason: '停权原因：',
  },
  en: {
    signIn: 'Sign In',
    account: 'Account',
    admin: 'Admin',
    accountTitle: 'Account & Linked Sign-In',
    close: 'Close',
    freeReadingNote: 'All stories are always free to read without signing in. Sign in to link Google & LINE and keep your reading activity.',
    signInGoogle: 'Sign in with Google',
    signInLine: 'Sign in with LINE',
    noProviderConfigured: 'Sign-in is not enabled yet. You can freely read all stories without an account.',
    lineInAppWarn: 'LINE in-app browser detected. Google sign-in may be blocked here — open in Safari/Chrome or sign in with LINE.',
    linkedAccountsTitle: 'Linked Accounts (Google ↔ LINE)',
    linkedAccountsHint: 'Link both Google and LINE so either sign-in opens the same account.',
    connected: 'Linked',
    notConnected: 'Not linked',
    linkGoogle: 'Link Google',
    linkLine: 'Link LINE',
    unlink: 'Unlink',
    unlinkConfirm: 'Unlink this sign-in method from your account?',
    needTwoToUnlink: 'Keep at least one sign-in method',
    signOut: 'Sign Out',
    signedOut: 'You have been signed out.',
    noticeLinked: 'Account linked! You can now sign in with either Google or LINE.',
    noticeMerged: 'Accounts merged! Your usage history from both accounts has been combined.',
    errorRevoked: 'This account has been revoked. Please contact the site administrator.',
    errorGeneric: 'Sign-in or linking could not be completed. Please try again.',
    errorConflict: 'That account is already linked to another user.',
    errorCancelled: 'Sign-in was cancelled.',
    loginCount: 'Sign-ins',
    adminTitle: 'Admin Console',
    totalUsers: 'Total Users',
    activeUsers: 'Active',
    revokedUsers: 'Revoked',
    linkedUsers: 'Linked Both',
    totalEvents: 'Total Events',
    events24h: 'Last 24h',
    events7d: 'Last 7d',
    searchPlaceholder: 'Search name, email, ID…',
    statusAll: 'All statuses',
    statusActive: 'Active',
    statusRevoked: 'Revoked',
    providerAll: 'All providers',
    providerGoogle: 'Google',
    providerLine: 'LINE',
    providerBoth: 'Both (Google + LINE)',
    refresh: 'Refresh',
    showingRange: 'Showing {from}–{to} of {total} users',
    noUsersFound: 'No matching users found.',
    prevPage: 'Previous',
    nextPage: 'Next',
    loadMore: 'Load More',
    pageInfo: 'Page {page} of {totalPages}',
    eventsCount: '{n} events',
    backToUsers: '← Back to Users',
    revokeBtn: 'Revoke',
    restoreBtn: 'Restore',
    deleteBtn: 'Delete User',
    revokePrompt: 'Enter a reason for revoking access (optional):',
    deleteConfirm: 'Permanently delete this user and all usage history? This cannot be undone.',
    protectedSelf: 'Protected (your account)',
    protectedOwner: 'Protected (owner)',
    activityTitle: 'Usage Activity Timeline',
    allTypes: 'All events',
    noEvents: 'No usage events recorded yet.',
    loading: 'Loading…',
    loadError: 'Failed to load data. Please retry.',
    ownerBadge: 'Owner',
    adminBadge: 'Admin',
    revokedReason: 'Reason: ',
  },
};

function getCurrentLang() {
  try {
    const htmlLang = (document.documentElement?.lang || '').toLowerCase();
    if (htmlLang === 'en' || htmlLang.startsWith('en-')) return 'en';
    if (htmlLang === 'zh-hans' || htmlLang.startsWith('zh-cn')) return 'zh-Hans';
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'zh-Hans' || saved === 'zh') return saved;
  } catch { /* ignore */ }
  return 'zh';
}

function tr(key, vars = null) {
  const lang = getCurrentLang();
  const table = COPY[lang] || COPY.zh;
  let text = table[key] || COPY.zh[key] || key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className') node.className = v;
    else if (k === 'textContent') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') {
      node.addEventListener(k.slice(2).toLowerCase(), v);
    } else if (v === true) {
      node.setAttribute(k, '');
    } else {
      node.setAttribute(k, String(v));
    }
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.append(document.createTextNode(String(child)));
    } else {
      node.append(child);
    }
  }
  return node;
}

function formatDate(iso) {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(getCurrentLang() === 'en' ? 'en-US' : 'zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function makeAvatar(url, name, className) {
  if (url && /^https?:\/\//i.test(url)) {
    const img = el('img', {
      className,
      src: url,
      alt: '',
      referrerpolicy: 'no-referrer',
      loading: 'lazy',
    });
    img.addEventListener('error', () => {
      const fallback = el('span', { className, textContent: (name || '?').slice(0, 1).toUpperCase() });
      img.replaceWith(fallback);
    });
    return img;
  }
  return el('span', { className, textContent: (name || '?').slice(0, 1).toUpperCase() });
}

function isLineInAppBrowser() {
  return /\bLine\//i.test(navigator.userAgent || '');
}

const state = {
  config: { googleEnabled: false, lineEnabled: false },
  user: null,
  loaded: false,
  accountBtn: null,
  adminBtn: null,
  accountDialog: null,
  adminDialog: null,
  adminState: {
    overview: null,
    q: '',
    status: 'all',
    provider: 'all',
    page: 1,
    limit: 50,
    users: [],
    total: 0,
    totalPages: 1,
    hasMore: false,
    selectedUserId: null,
    activityData: null,
    activityPage: 1,
    activityType: '',
  },
};

let toastTimer = null;
function showToast(message, isError = false) {
  if (!document.body) return;
  const existing = document.getElementById('ft-auth-toast');
  if (existing) existing.remove();
  if (toastTimer) clearTimeout(toastTimer);

  const toast = el(
    'div',
    {
      id: 'ft-auth-toast',
      className: `ft-toast${isError ? ' is-error' : ''}`,
      role: 'status',
      'aria-live': 'polite',
      'data-no-i18n': true,
    },
    [
      el('span', { textContent: message }),
      el('button', {
        type: 'button',
        className: 'ft-toast-close',
        'aria-label': tr('close'),
        textContent: '×',
        onClick: () => toast.remove(),
      }),
    ]
  );
  document.body.append(toast);
  toastTimer = setTimeout(() => toast.remove(), 6000);
}

function handleAuthQueryNotices() {
  try {
    const url = new URL(location.href);
    const notice = url.searchParams.get('auth_notice');
    const error = url.searchParams.get('auth_error');
    if (!notice && !error) return;

    if (notice === 'linked') showToast(tr('noticeLinked'), false);
    else if (notice === 'merged') showToast(tr('noticeMerged'), false);
    else if (error === 'revoked') showToast(tr('errorRevoked'), true);
    else if (error === 'oauth_cancelled') showToast(tr('errorCancelled'), true);
    else if (error === 'provider_already_linked' || error === 'merge_provider_conflict') {
      showToast(tr('errorConflict'), true);
    } else if (error) {
      showToast(tr('errorGeneric'), true);
    }

    url.searchParams.delete('auth_notice');
    url.searchParams.delete('auth_error');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch { /* ignore */ }
}

function currentReturnTo() {
  return `${location.pathname}${location.search}${location.hash}`;
}

function buildAuthUrl(provider, mode = 'login') {
  const params = new URLSearchParams({ returnTo: currentReturnTo() });
  if (mode === 'link') params.set('mode', 'link');
  return `/api/auth/${provider}/start?${params.toString()}`;
}

export function trackEvent(eventType, details = {}) {
  if (!state.user) return;
  const payload = {
    eventType,
    storySlug: details.storySlug || getStorySlugFromUrl() || undefined,
    storyTitle: details.storyTitle || getStoryTitleFromDom() || undefined,
    lang: details.lang || getCurrentLang(),
    query: details.query || undefined,
    meta: details.meta || undefined,
  };
  try {
    fetch('/api/usage/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => {});
  } catch { /* ignore */ }
}

function getStorySlugFromUrl() {
  try {
    return new URLSearchParams(location.search).get('s') || null;
  } catch {
    return null;
  }
}

function getStoryTitleFromDom() {
  const h1 = document.querySelector('main h1, #exp-root h1, .story-top h1');
  const txt = h1?.textContent?.trim();
  return txt && txt.length <= 200 ? txt : null;
}

function renderHeaderButtons() {
  const nav = document.querySelector('.header-actions');
  if (!nav) return;

  if (!state.accountBtn) {
    state.accountBtn = el('button', {
      id: 'ft-account-open',
      type: 'button',
      className: 'ft-auth-btn',
      'data-no-i18n': true,
      onClick: () => openAccountDialog(),
    });
    nav.append(state.accountBtn);
  }

  state.accountBtn.textContent = '';
  if (state.user) {
    state.accountBtn.append(
      makeAvatar(state.user.avatarUrl, state.user.displayName || state.user.email, 'ft-auth-avatar-sm'),
      el('span', { className: 'ft-auth-label', textContent: state.user.displayName || tr('account') })
    );
    state.accountBtn.setAttribute('aria-label', tr('accountTitle'));
  } else {
    state.accountBtn.append(el('span', { textContent: tr('signIn') }));
    state.accountBtn.setAttribute('aria-label', tr('signIn'));
  }

  if (state.user?.isAdmin) {
    if (!state.adminBtn) {
      state.adminBtn = el('button', {
        id: 'ft-admin-open',
        type: 'button',
        className: 'ft-auth-btn ft-auth-btn-admin',
        'data-no-i18n': true,
        onClick: () => openAdminDialog(),
      });
      nav.append(state.adminBtn);
    }
    state.adminBtn.textContent = tr('admin');
    state.adminBtn.hidden = false;
  } else if (state.adminBtn) {
    state.adminBtn.remove();
    state.adminBtn = null;
  }
}

function ensureDialog(id, extraClass = '') {
  let dlg = document.getElementById(id);
  if (!dlg) {
    dlg = el('dialog', {
      id,
      className: `ft-dialog${extraClass ? ` ${extraClass}` : ''}`,
      'data-no-i18n': true,
    });
    dlg.addEventListener('click', e => {
      if (e.target === dlg) dlg.close();
    });
    document.body.append(dlg);
  }
  return dlg;
}

function renderAccountDialog() {
  const dlg = ensureDialog('ft-account-dialog');
  state.accountDialog = dlg;
  dlg.textContent = '';

  const body = el('div', { className: 'ft-dialog-body' });

  if (!state.user) {
    body.append(el('p', { className: 'ft-note', textContent: tr('freeReadingNote') }));
    if (isLineInAppBrowser() && state.config.googleEnabled) {
      body.append(el('div', { className: 'ft-warn-box', textContent: tr('lineInAppWarn') }));
    }

    const stack = el('div', { className: 'ft-oauth-stack' });
    if (state.config.googleEnabled) {
      stack.append(
        el('a', {
          className: 'ft-oauth-btn ft-oauth-google',
          href: buildAuthUrl('google', 'login'),
          textContent: tr('signInGoogle'),
        })
      );
    }
    if (state.config.lineEnabled) {
      stack.append(
        el('a', {
          className: 'ft-oauth-btn ft-oauth-line',
          href: buildAuthUrl('line', 'login'),
          textContent: tr('signInLine'),
        })
      );
    }
    if (!state.config.googleEnabled && !state.config.lineEnabled) {
      stack.append(el('div', { className: 'ft-empty', textContent: tr('noProviderConfigured') }));
    }
    body.append(stack);
  } else {
    const u = state.user;
    const identities = Array.isArray(u.identities) ? u.identities : [];
    const googleId = identities.find(i => i.provider === 'google');
    const lineId = identities.find(i => i.provider === 'line');
    const canUnlink = identities.length >= 2;

    body.append(
      el('div', { className: 'ft-profile-card' }, [
        makeAvatar(u.avatarUrl, u.displayName || u.email, 'ft-avatar-lg'),
        el('div', { className: 'ft-profile-info' }, [
          el('div', { className: 'ft-profile-name', textContent: u.displayName || tr('account') }),
          u.email ? el('div', { className: 'ft-profile-email', textContent: u.email }) : null,
          el('div', {
            className: 'ft-profile-email',
            textContent: `${tr('loginCount')}: ${u.loginCount || 1}`,
          }),
        ]),
      ])
    );

    body.append(el('h3', { className: 'ft-section-title', textContent: tr('linkedAccountsTitle') }));
    body.append(el('p', { className: 'ft-note', textContent: tr('linkedAccountsHint') }));

    const list = el('div', { className: 'ft-link-list' });
    for (const [provider, label, idRow, enabled, linkLabel] of [
      ['google', 'Google', googleId, state.config.googleEnabled, tr('linkGoogle')],
      ['line', 'LINE', lineId, state.config.lineEnabled, tr('linkLine')],
    ]) {
      const actionArea = el('div');
      if (idRow) {
        const unlinkBtn = el('button', {
          type: 'button',
          className: 'ft-btn ft-btn-danger',
          disabled: !canUnlink,
          title: canUnlink ? tr('unlink') : tr('needTwoToUnlink'),
          textContent: tr('unlink'),
          onClick: async () => {
            if (!canUnlink) return;
            if (!window.confirm(tr('unlinkConfirm'))) return;
            unlinkBtn.disabled = true;
            try {
              const res = await fetch('/api/auth/unlink', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ provider }),
                credentials: 'same-origin',
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'unlink_failed');
              state.user = data.user;
              renderHeaderButtons();
              renderAccountDialog();
            } catch {
              showToast(tr('errorGeneric'), true);
              unlinkBtn.disabled = false;
            }
          },
        });
        actionArea.append(unlinkBtn);
      } else if (enabled) {
        actionArea.append(
          el('a', {
            className: 'ft-btn ft-btn-primary',
            href: buildAuthUrl(provider, 'link'),
            textContent: linkLabel,
          })
        );
      }

      list.append(
        el('div', { className: 'ft-link-row' }, [
          el('div', { className: 'ft-link-meta' }, [
            el('div', { className: 'ft-link-provider' }, [
              el('span', {
                className: `ft-badge ${provider === 'google' ? 'ft-badge-google' : 'ft-badge-line'}`,
                textContent: label,
              }),
              el('span', { textContent: idRow ? tr('connected') : tr('notConnected') }),
            ]),
            idRow
              ? el('div', {
                  className: 'ft-link-sub',
                  textContent: idRow.email || idRow.displayName || idRow.providerSub,
                })
              : null,
          ]),
          actionArea,
        ])
      );
    }
    body.append(list);

    const footer = el('div', { className: 'ft-account-footer' });
    if (u.isAdmin) {
      footer.append(
        el('button', {
          type: 'button',
          className: 'ft-btn ft-btn-primary',
          textContent: tr('admin'),
          onClick: () => {
            dlg.close();
            openAdminDialog();
          },
        })
      );
    }
    footer.append(
      el('button', {
        type: 'button',
        className: 'ft-btn ft-btn-danger',
        textContent: tr('signOut'),
        onClick: async () => {
          try {
            await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
          } catch { /* ignore */ }
          state.user = null;
          dlg.close();
          renderHeaderButtons();
          showToast(tr('signedOut'), false);
        },
      })
    );
    body.append(footer);
  }

  dlg.append(
    el('div', { className: 'ft-dialog-wrap' }, [
      el('div', { className: 'ft-dialog-header' }, [
        el('h2', { className: 'ft-dialog-title', textContent: tr('accountTitle') }),
        el('button', {
          type: 'button',
          className: 'ft-dialog-close',
          'aria-label': tr('close'),
          textContent: '×',
          onClick: () => dlg.close(),
        }),
      ]),
      body,
    ])
  );
}

function openAccountDialog() {
  renderAccountDialog();
  if (!state.accountDialog.open) state.accountDialog.showModal();
}

// === Admin Console ===

async function fetchAdminOverview() {
  const res = await fetch('/api/admin/overview', { credentials: 'same-origin' });
  if (!res.ok) throw new Error('overview_failed');
  state.adminState.overview = await res.json();
}

async function fetchAdminUsers(append = false) {
  const a = state.adminState;
  const params = new URLSearchParams({
    page: String(a.page),
    limit: String(a.limit),
    status: a.status,
    provider: a.provider,
  });
  if (a.q) params.set('q', a.q);
  const res = await fetch(`/api/admin/users?${params.toString()}`, { credentials: 'same-origin' });
  if (!res.ok) throw new Error('users_failed');
  const data = await res.json();
  a.users = append ? [...a.users, ...data.users] : data.users;
  a.total = data.total;
  a.totalPages = data.totalPages;
  a.hasMore = data.hasMore;
}

async function fetchAdminUserActivity(userId, append = false) {
  const a = state.adminState;
  const params = new URLSearchParams({
    page: String(a.activityPage),
    limit: '50',
  });
  if (a.activityType) params.set('type', a.activityType);
  const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/activity?${params.toString()}`, {
    credentials: 'same-origin',
  });
  if (!res.ok) throw new Error('activity_failed');
  const data = await res.json();
  if (append && a.activityData) {
    a.activityData = {
      ...data,
      events: [...a.activityData.events, ...data.events],
    };
  } else {
    a.activityData = data;
  }
}

function renderAdminDialog() {
  const dlg = ensureDialog('ft-admin-dialog', 'ft-dialog-admin');
  state.adminDialog = dlg;
  dlg.textContent = '';

  const a = state.adminState;
  const body = el('div', { className: 'ft-dialog-body' });

  if (a.selectedUserId) {
    renderAdminUserDetail(body);
  } else {
    renderAdminUserList(body);
  }

  dlg.append(
    el('div', { className: 'ft-dialog-wrap' }, [
      el('div', { className: 'ft-dialog-header' }, [
        el('h2', { className: 'ft-dialog-title', textContent: tr('adminTitle') }),
        el('button', {
          type: 'button',
          className: 'ft-dialog-close',
          'aria-label': tr('close'),
          textContent: '×',
          onClick: () => dlg.close(),
        }),
      ]),
      body,
    ])
  );
}

function renderAdminUserList(body) {
  const a = state.adminState;

  if (a.overview) {
    const ov = a.overview;
    const grid = el('div', { className: 'ft-kpi-grid' });
    for (const [label, val] of [
      [tr('totalUsers'), ov.totalUsers],
      [tr('activeUsers'), ov.activeUsers],
      [tr('revokedUsers'), ov.revokedUsers],
      [tr('linkedUsers'), ov.linkedUsers],
      [tr('totalEvents'), ov.totalEvents],
      [tr('events24h'), ov.events24h],
      [tr('events7d'), ov.events7d],
    ]) {
      grid.append(
        el('div', { className: 'ft-kpi-card' }, [
          el('div', { className: 'ft-kpi-label', textContent: label }),
          el('div', { className: 'ft-kpi-value', textContent: String(val ?? 0) }),
        ])
      );
    }
    body.append(grid);
  }

  let searchTimer = null;
  const searchInput = el('input', {
    type: 'search',
    placeholder: tr('searchPlaceholder'),
    value: a.q,
    'aria-label': tr('searchPlaceholder'),
  });
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      a.q = searchInput.value.trim();
      a.page = 1;
      await reloadAdminList();
    }, 280);
  });

  const statusSelect = el('select', { 'aria-label': tr('statusAll') }, [
    el('option', { value: 'all', textContent: tr('statusAll'), selected: a.status === 'all' }),
    el('option', { value: 'active', textContent: tr('statusActive'), selected: a.status === 'active' }),
    el('option', { value: 'revoked', textContent: tr('statusRevoked'), selected: a.status === 'revoked' }),
  ]);
  statusSelect.addEventListener('change', async () => {
    a.status = statusSelect.value;
    a.page = 1;
    await reloadAdminList();
  });

  const providerSelect = el('select', { 'aria-label': tr('providerAll') }, [
    el('option', { value: 'all', textContent: tr('providerAll'), selected: a.provider === 'all' }),
    el('option', { value: 'google', textContent: tr('providerGoogle'), selected: a.provider === 'google' }),
    el('option', { value: 'line', textContent: tr('providerLine'), selected: a.provider === 'line' }),
    el('option', { value: 'both', textContent: tr('providerBoth'), selected: a.provider === 'both' }),
  ]);
  providerSelect.addEventListener('change', async () => {
    a.provider = providerSelect.value;
    a.page = 1;
    await reloadAdminList();
  });

  const refreshBtn = el('button', {
    type: 'button',
    className: 'ft-btn',
    textContent: tr('refresh'),
    onClick: () => loadAdminDashboard(),
  });

  body.append(
    el('div', { className: 'ft-admin-toolbar' }, [
      searchInput,
      statusSelect,
      providerSelect,
      refreshBtn,
    ])
  );

  const from = a.total === 0 ? 0 : (a.page - 1) * a.limit + 1;
  const to = Math.min(a.total, (a.page - 1) * a.limit + a.users.length);
  body.append(
    el('div', { className: 'ft-admin-meta' }, [
      el('span', { textContent: tr('showingRange', { from, to, total: a.total }) }),
      el('span', { textContent: tr('pageInfo', { page: a.page, totalPages: a.totalPages }) }),
    ])
  );

  if (!a.users.length) {
    body.append(el('div', { className: 'ft-empty', textContent: tr('noUsersFound') }));
    return;
  }

  const list = el('div', { className: 'ft-user-list' });
  for (const u of a.users) {
    const badges = el('div', { className: 'ft-user-badges' });
    const providers = new Set((u.identities || []).map(i => i.provider));
    if (providers.size === 0 && u.provider) providers.add(u.provider);
    if (providers.has('google')) {
      badges.append(el('span', { className: 'ft-badge ft-badge-google', textContent: 'Google' }));
    }
    if (providers.has('line')) {
      badges.append(el('span', { className: 'ft-badge ft-badge-line', textContent: 'LINE' }));
    }
    badges.append(
      el('span', {
        className: `ft-badge ${u.status === 'revoked' ? 'ft-badge-revoked' : 'ft-badge-active'}`,
        textContent: u.status === 'revoked' ? tr('statusRevoked') : tr('statusActive'),
      })
    );
    if (u.isOwner) {
      badges.append(el('span', { className: 'ft-badge ft-badge-admin', textContent: tr('ownerBadge') }));
    } else if (u.isAdmin) {
      badges.append(el('span', { className: 'ft-badge ft-badge-admin', textContent: tr('adminBadge') }));
    }

    const row = el(
      'div',
      {
        className: 'ft-user-row',
        tabindex: '0',
        role: 'button',
        onClick: () => openAdminUserDetail(u.id),
        onKeydown: e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openAdminUserDetail(u.id);
          }
        },
      },
      [
        el('div', { className: 'ft-user-main' }, [
          makeAvatar(u.avatarUrl, u.displayName || u.email, 'ft-auth-avatar-sm'),
          el('div', { className: 'ft-user-text' }, [
            el('div', { className: 'ft-user-name', textContent: u.displayName || u.email || u.id }),
            el('div', { className: 'ft-user-sub', textContent: u.email || u.id }),
          ]),
        ]),
        badges,
        el('div', { className: 'ft-user-stats' }, [
          el('div', { textContent: tr('eventsCount', { n: u.eventCount ?? 0 }) }),
          el('div', { textContent: formatDate(u.lastActiveAt) }),
        ]),
      ]
    );
    list.append(row);
  }
  body.append(list);

  // Pagination controls (prev / next / load more)
  const pager = el('div', { className: 'ft-pager' }, [
    el('div', { className: 'ft-pager-group' }, [
      el('button', {
        type: 'button',
        className: 'ft-btn',
        disabled: a.page <= 1,
        textContent: tr('prevPage'),
        onClick: async () => {
          if (a.page <= 1) return;
          a.page -= 1;
          await reloadAdminList();
        },
      }),
      el('button', {
        type: 'button',
        className: 'ft-btn',
        disabled: a.page >= a.totalPages,
        textContent: tr('nextPage'),
        onClick: async () => {
          if (a.page >= a.totalPages) return;
          a.page += 1;
          await reloadAdminList();
        },
      }),
    ]),
    a.hasMore
      ? el('button', {
          type: 'button',
          className: 'ft-btn ft-btn-primary',
          textContent: tr('loadMore'),
          onClick: async () => {
            a.page += 1;
            await fetchAdminUsers(true);
            renderAdminDialog();
          },
        })
      : null,
  ]);
  body.append(pager);
}

function renderAdminUserDetail(body) {
  const a = state.adminState;
  const data = a.activityData;

  const backBtn = el('button', {
    type: 'button',
    className: 'ft-btn',
    textContent: tr('backToUsers'),
    onClick: () => {
      a.selectedUserId = null;
      a.activityData = null;
      a.activityPage = 1;
      a.activityType = '';
      renderAdminDialog();
    },
  });

  if (!data) {
    body.append(backBtn, el('div', { className: 'ft-empty', textContent: tr('loading') }));
    return;
  }

  const u = data.user;
  const isSelf = state.user && u.id === state.user.id;
  const isProtected = isSelf || u.isOwner;

  const actionGroup = el('div', { className: 'ft-detail-actions' });
  if (isProtected) {
    actionGroup.append(
      el('span', {
        className: 'ft-badge ft-badge-admin',
        textContent: isSelf ? tr('protectedSelf') : tr('protectedOwner'),
      })
    );
  } else {
    if (u.status === 'revoked') {
      actionGroup.append(
        el('button', {
          type: 'button',
          className: 'ft-btn ft-btn-primary',
          textContent: tr('restoreBtn'),
          onClick: async () => {
            const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}/restore`, {
              method: 'POST',
              credentials: 'same-origin',
            });
            if (res.ok) {
              await Promise.all([fetchAdminOverview(), fetchAdminUsers(false), fetchAdminUserActivity(u.id, false)]);
              renderAdminDialog();
            } else {
              showToast(tr('errorGeneric'), true);
            }
          },
        })
      );
    } else {
      actionGroup.append(
        el('button', {
          type: 'button',
          className: 'ft-btn ft-btn-danger',
          textContent: tr('revokeBtn'),
          onClick: async () => {
            const reason = window.prompt(tr('revokePrompt'), '');
            if (reason === null) return;
            const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}/revoke`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ reason }),
              credentials: 'same-origin',
            });
            if (res.ok) {
              await Promise.all([fetchAdminOverview(), fetchAdminUsers(false), fetchAdminUserActivity(u.id, false)]);
              renderAdminDialog();
            } else {
              showToast(tr('errorGeneric'), true);
            }
          },
        })
      );
    }
    actionGroup.append(
      el('button', {
        type: 'button',
        className: 'ft-btn ft-btn-danger',
        textContent: tr('deleteBtn'),
        onClick: async () => {
          if (!window.confirm(tr('deleteConfirm'))) return;
          const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
            method: 'DELETE',
            credentials: 'same-origin',
          });
          if (res.ok) {
            a.selectedUserId = null;
            a.activityData = null;
            await Promise.all([fetchAdminOverview(), fetchAdminUsers(false)]);
            renderAdminDialog();
          } else {
            showToast(tr('errorGeneric'), true);
          }
        },
      })
    );
  }

  body.append(el('div', { className: 'ft-detail-header' }, [backBtn, actionGroup]));

  body.append(
    el('div', { className: 'ft-profile-card' }, [
      makeAvatar(u.avatarUrl, u.displayName || u.email, 'ft-avatar-lg'),
      el('div', { className: 'ft-profile-info' }, [
        el('div', { className: 'ft-profile-name', textContent: u.displayName || u.id }),
        u.email ? el('div', { className: 'ft-profile-email', textContent: u.email }) : null,
        el('div', {
          className: 'ft-profile-email',
          textContent: `${tr('loginCount')}: ${u.loginCount || 0} · ${formatDate(u.lastActiveAt)}`,
        }),
        u.status === 'revoked' && u.revokedReason
          ? el('div', {
              className: 'ft-profile-email',
              textContent: `${tr('revokedReason')}${u.revokedReason}`,
            })
          : null,
      ]),
    ])
  );

  // Linked identities
  const idChips = el('div', { className: 'ft-user-badges' });
  for (const id of data.identities || []) {
    idChips.append(
      el('span', {
        className: `ft-badge ${id.provider === 'google' ? 'ft-badge-google' : 'ft-badge-line'}`,
        textContent: `${id.provider.toUpperCase()}: ${id.email || id.displayName || id.providerSub}`,
      })
    );
  }
  body.append(idChips);

  // Summary chips
  if (Array.isArray(data.summary) && data.summary.length > 0) {
    const chips = el('div', { className: 'ft-summary-chips' });
    for (const s of data.summary) {
      chips.append(
        el('span', {
          className: 'ft-summary-chip',
          textContent: `${s.eventType}: ${s.count}`,
        })
      );
    }
    body.append(chips);
  }

  body.append(el('h3', { className: 'ft-section-title', textContent: tr('activityTitle') }));

  if (!data.events || data.events.length === 0) {
    body.append(el('div', { className: 'ft-empty', textContent: tr('noEvents') }));
    return;
  }

  const timeline = el('div', { className: 'ft-timeline' });
  for (const ev of data.events) {
    const detailParts = [ev.eventType];
    if (ev.storyTitle || ev.storySlug) detailParts.push(ev.storyTitle || ev.storySlug);
    if (ev.query) detailParts.push(`"${ev.query}"`);
    if (ev.lang) detailParts.push(`[${ev.lang}]`);
    timeline.append(
      el('div', { className: 'ft-event-item' }, [
        el('div', { className: 'ft-event-left', textContent: detailParts.join(' · ') }),
        el('div', { className: 'ft-event-time', textContent: formatDate(ev.createdAt) }),
      ])
    );
  }
  body.append(timeline);

  if (data.hasMore) {
    body.append(
      el('div', { className: 'ft-pager' }, [
        el('button', {
          type: 'button',
          className: 'ft-btn ft-btn-primary',
          textContent: tr('loadMore'),
          onClick: async () => {
            a.activityPage += 1;
            await fetchAdminUserActivity(u.id, true);
            renderAdminDialog();
          },
        }),
      ])
    );
  }
}

async function reloadAdminList() {
  try {
    await fetchAdminUsers(false);
    renderAdminDialog();
  } catch {
    showToast(tr('loadError'), true);
  }
}

async function openAdminUserDetail(userId) {
  const a = state.adminState;
  a.selectedUserId = userId;
  a.activityPage = 1;
  a.activityType = '';
  a.activityData = null;
  renderAdminDialog();
  try {
    await fetchAdminUserActivity(userId, false);
    renderAdminDialog();
  } catch {
    showToast(tr('loadError'), true);
  }
}

async function loadAdminDashboard() {
  try {
    await Promise.all([fetchAdminOverview(), fetchAdminUsers(false)]);
    renderAdminDialog();
  } catch {
    showToast(tr('loadError'), true);
  }
}

async function openAdminDialog() {
  if (!state.user?.isAdmin) return;
  state.adminState.selectedUserId = null;
  state.adminState.page = 1;
  renderAdminDialog();
  if (!state.adminDialog.open) state.adminDialog.showModal();
  await loadAdminDashboard();
}

// === Automatic Usage Tracking (logged-in users only) ===

let trackingInstalled = false;
function installUsageTracking() {
  if (trackingInstalled) return;
  trackingInstalled = true;

  const slug = getStorySlugFromUrl();
  if (slug || /\/(story|book)(\.html)?$/i.test(location.pathname)) {
    // Wait briefly for story title to render
    setTimeout(() => {
      trackEvent('story_view', {
        storySlug: slug || 'default',
        storyTitle: getStoryTitleFromDom() || undefined,
      });
    }, 600);
  } else {
    trackEvent('page_view', { meta: { path: location.pathname } });
  }

  // Search tracking (debounced)
  let searchDebounce = null;
  document.addEventListener('input', e => {
    const target = e.target;
    if (target && target.id === 'catalog-search') {
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        const q = target.value.trim();
        if (q) trackEvent('search', { query: q });
      }, 700);
    }
  });

  // Filter, language switch, speed, bookmark, narration button clicks
  document.addEventListener('click', e => {
    const btn = e.target?.closest?.('button, a');
    if (!btn) return;

    if (btn.closest('#catalog-units') || btn.closest('#status-filters')) {
      trackEvent('filter', { query: btn.textContent?.trim() || '' });
      return;
    }

    if (btn.closest('#lang-toggle')) {
      trackEvent('lang_switch', { meta: { label: btn.textContent?.trim() || '' } });
      return;
    }

    if (btn.dataset?.rate || btn.dataset?.speed || btn.classList.contains('speed-btn')) {
      trackEvent('narration_speed', {
        meta: { rate: btn.dataset?.rate || btn.dataset?.speed || btn.textContent?.trim() },
      });
      return;
    }

    if (btn.dataset?.bookmark || btn.id === 'bookmark-btn') {
      trackEvent('bookmark');
    }
  });

  // Media play events (capture phase because media play doesn't bubble)
  let lastVideoTrack = 0;
  let lastAudioTrack = 0;
  document.addEventListener(
    'play',
    e => {
      const target = e.target;
      const now = Date.now();
      if (target?.tagName === 'VIDEO' && now - lastVideoTrack > 3000) {
        lastVideoTrack = now;
        trackEvent('video_play');
      } else if (target?.tagName === 'AUDIO' && now - lastAudioTrack > 3000) {
        lastAudioTrack = now;
        trackEvent('narration_play');
      }
    },
    true
  );

  // Expose helper
  window.ft365TrackEvent = trackEvent;
}

function observeLangChanges() {
  const rerender = () => {
    renderHeaderButtons();
    if (state.accountDialog?.open) renderAccountDialog();
    if (state.adminDialog?.open) renderAdminDialog();
  };
  window.addEventListener('langchange', rerender);
  if (typeof MutationObserver !== 'undefined' && document.documentElement) {
    const mo = new MutationObserver(rerender);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  }
}

async function initAuthAdmin() {
  handleAuthQueryNotices();
  renderHeaderButtons();
  observeLangChanges();

  try {
    const [cfgRes, meRes] = await Promise.all([
      fetch('/api/auth/config', { credentials: 'same-origin' }).catch(() => null),
      fetch('/api/auth/me', { credentials: 'same-origin' }).catch(() => null),
    ]);

    if (cfgRes && cfgRes.ok) {
      const cfg = await cfgRes.json();
      state.config = {
        googleEnabled: Boolean(cfg.googleEnabled),
        lineEnabled: Boolean(cfg.lineEnabled),
      };
    }

    if (meRes) {
      const me = await meRes.json().catch(() => null);
      if (meRes.status === 403 && me?.revoked) {
        state.user = null;
        showToast(tr('errorRevoked'), true);
      } else if (meRes.ok && me?.authenticated && me.user) {
        state.user = me.user;
      } else {
        state.user = null;
      }
    }
  } catch {
    // Non-blocking: stories remain freely readable even if API is unreachable
  }

  state.loaded = true;
  renderHeaderButtons();
  if (state.accountDialog?.open) renderAccountDialog();
  if (state.user) installUsageTracking();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAuthAdmin, { once: true });
  } else {
    initAuthAdmin();
  }
}
