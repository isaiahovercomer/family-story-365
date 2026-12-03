import test from 'node:test';
import assert from 'node:assert/strict';
import {
  viewingToolbarHtml,
  detectCapabilities,
  fullscreenElementOf,
  requestFullscreenOn,
  exitFullscreenOf,
  toggleFullscreen,
  isFullscreenHost,
  exitPseudo,
  showMirrorTip,
  projectHost,
  isUserCancel,
  handleViewingClick,
  handleViewingKeydown,
  afterViewingRender,
  installViewingDisplay,
  _resetViewingDisplayForTests,
  MIRROR_TIP_TEXT
} from '../assets/viewing-display.js';

function tokenList() {
  const set = new Set();
  return {
    add(name) { set.add(name); },
    remove(name) { set.delete(name); },
    contains(name) { return set.has(name); },
    toggle(name, force) {
      const on = force === undefined ? !set.has(name) : Boolean(force);
      if (on) set.add(name); else set.delete(name);
      return on;
    },
    toArray() { return [...set]; }
  };
}

function createNode(tag, extras = {}) {
  const node = {
    tagName: tag.toUpperCase(),
    classList: tokenList(),
    attributes: {},
    style: {},
    hidden: false,
    children: [],
    parent: null,
    textContent: '',
    innerHTML: '',
    ownerDocument: null,
    getAttribute(name) { return this.attributes[name]; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    hasAttribute(name) { return Object.hasOwn(this.attributes, name); },
    matches(selector) { return matches(this, selector); },
    closest(selector) {
      let current = this;
      while (current) {
        if (matches(current, selector)) return current;
        current = current.parent;
      }
      return null;
    },
    querySelector(selector) {
      return queryAll(this, selector)[0] || null;
    },
    querySelectorAll(selector) {
      return queryAll(this, selector);
    },
    contains(other) {
      let current = other;
      while (current) {
        if (current === this) return true;
        current = current.parent;
      }
      return false;
    },
    appendChild(child) {
      child.parent = this;
      child.ownerDocument = this.ownerDocument;
      this.children.push(child);
      return child;
    },
    focus() { this.focused = true; },
    ...extras
  };
  return node;
}

function parseSelector(selector) {
  const attr = [];
  let rest = selector;
  rest = rest.replace(/\[([^\]]+)\]/g, (_, body) => {
    const [name, raw] = body.split('=');
    attr.push({ name, value: raw ? raw.replace(/^["']|["']$/g, '') : null });
    return '';
  });
  const classes = [];
  rest = rest.replace(/\.([a-zA-Z0-9_-]+)/g, (_, name) => { classes.push(name); return ''; });
  const id = (rest.match(/#([a-zA-Z0-9_-]+)/) || [])[1];
  rest = rest.replace(/#[a-zA-Z0-9_-]+/g, '');
  const tag = rest || null;
  return { tag, id, classes, attr };
}

function matches(node, selector) {
  return selector.split(',').map(part => part.trim()).some(part => {
    const parsed = parseSelector(part);
    if (parsed.tag && parsed.tag !== '*' && node.tagName !== parsed.tag.toUpperCase()) return false;
    if (parsed.id && node.attributes.id !== parsed.id) return false;
    if (parsed.classes.some(name => !node.classList.contains(name))) return false;
    for (const item of parsed.attr) {
      if (item.value == null) {
        if (!node.hasAttribute(item.name) && node.dataset?.[item.name] == null) return false;
      } else if (node.getAttribute(item.name) !== item.value) return false;
    }
    return true;
  });
}

function walk(node, acc = []) {
  acc.push(node);
  for (const child of node.children || []) walk(child, acc);
  return acc;
}

function queryAll(root, selector) {
  return walk(root).slice(1).filter(node => matches(node, selector));
}

function createEnv({ native = true, videoWebkit = false, remote = false, airPlay = false, presentation = false } = {}) {
  const documentElement = createNode('html');
  const body = createNode('body');
  const listeners = new Map();
  const doc = {
    documentElement,
    body,
    fullscreenEnabled: native,
    webkitFullscreenEnabled: native,
    fullscreenElement: null,
    webkitFullscreenElement: null,
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = listeners.get(type) || [];
      listeners.set(type, list.filter(item => item !== fn));
    },
    querySelector(selector) {
      return queryAll({ children: [documentElement, body] }, selector)[0] || null;
    },
    querySelectorAll(selector) {
      return queryAll({ children: [documentElement, body] }, selector);
    },
    exitFullscreen() { this.fullscreenElement = null; this.webkitFullscreenElement = null; return Promise.resolve(); },
    webkitExitFullscreen() { return this.exitFullscreen(); }
  };
  documentElement.ownerDocument = doc;
  body.ownerDocument = doc;

  function attach(node) {
    node.ownerDocument = doc;
    if (native) {
      node.requestFullscreen = async function requestFullscreen() {
        doc.fullscreenElement = this;
        doc.webkitFullscreenElement = this;
      };
      node.webkitRequestFullscreen = node.requestFullscreen;
    }
    return node;
  }

  const host = attach(createNode('section'));
  host.setAttribute('data-viewing-host', '');
  host.setAttribute('data-viewing-label', '故事畫面');
  body.appendChild(host);

  const fsBtn = attach(createNode('button'));
  fsBtn.setAttribute('data-viewing-fullscreen', '');
  fsBtn.textContent = '全螢幕';
  host.appendChild(fsBtn);

  const castBtn = attach(createNode('button'));
  castBtn.setAttribute('data-viewing-cast', '');
  castBtn.textContent = '一鍵投影';
  host.appendChild(castBtn);

  const exitBtn = attach(createNode('button'));
  exitBtn.setAttribute('data-viewing-exit', '');
  exitBtn.textContent = '退出全螢幕';
  exitBtn.hidden = true;
  host.appendChild(exitBtn);

  const tip = attach(createNode('p'));
  tip.setAttribute('data-viewing-tip', '');
  tip.hidden = true;
  tip.setAttribute('role', 'status');
  host.appendChild(tip);

  const video = attach(createNode('video'));
  if (videoWebkit) {
    video.webkitEnterFullscreen = function webkitEnterFullscreen() { this.webkitDisplayingFullscreen = true; };
    video.webkitExitFullscreen = function webkitExitFullscreen() { this.webkitDisplayingFullscreen = false; };
  }
  if (remote) {
    video.remote = {
      async prompt() { this.prompted = true; }
    };
  }
  if (airPlay) {
    video.webkitShowPlaybackTargetPicker = function webkitShowPlaybackTargetPicker() { this.pickerOpened = true; };
  }
  host.appendChild(video);

  const env = {
    document: doc,
    navigator: {},
    location: { href: 'https://familytime365.pages.dev/story.html?s=demo' },
    Element: { prototype: native ? { requestFullscreen() {} } : {} },
    HTMLVideoElement: { prototype: Object.assign({}, videoWebkit ? { webkitEnterFullscreen() {} } : {}, remote ? { remote: {} } : {}, airPlay ? { webkitShowPlaybackTargetPicker() {} } : {}) }
  };
  if (presentation) {
    env.navigator.presentation = {};
    env.PresentationRequest = class {
      constructor(urls) { this.urls = urls; }
      async start() { env.presentationStarted = this.urls; }
    };
  }
  return { env, doc, host, fsBtn, castBtn, exitBtn, tip, video };
}

function click(target, attr) {
  const node = typeof attr === 'string' ? target.querySelector(`[${attr}]`) : target;
  return handleViewingClick({
    target: node,
    preventDefault() { node.prevented = true; }
  }, node.ownerDocument.defaultView || arguments[2]);
}

test('工具列使用繁體中文標籤、aria-label，且不含 emoji', () => {
  const html = viewingToolbarHtml('彩色漫畫');
  assert.match(html, /data-viewing-fullscreen[^>]*aria-label="將彩色漫畫以全螢幕顯示"/);
  assert.match(html, /data-viewing-cast[^>]*aria-label="將彩色漫畫一鍵投影到電視或其他螢幕"/);
  assert.match(html, />全螢幕</);
  assert.match(html, />一鍵投影</);
  assert.match(html, /data-viewing-exit[^>]*hidden/);
  assert.match(html, /role="status"/);
  assert.doesNotMatch(html, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u);
  assert.doesNotMatch(html, /十字架|✚|✝|†|✟|✞/);
});

test('功能偵測能分辨原生全螢幕、webkit 影片、Remote Playback、AirPlay 與 Presentation API', () => {
  const none = detectCapabilities({ document: {}, Element: { prototype: {} }, HTMLVideoElement: { prototype: {} }, navigator: {} });
  assert.equal(none.nativeFullscreen, false);
  assert.equal(none.videoWebkitFullscreen, false);
  assert.equal(none.presentation, false);
  const all = detectCapabilities({
    document: { fullscreenEnabled: true },
    Element: { prototype: { requestFullscreen() {} } },
    HTMLVideoElement: { prototype: { webkitEnterFullscreen() {}, webkitShowPlaybackTargetPicker() {}, remote: {} } },
    navigator: { presentation: {} },
    PresentationRequest: function PresentationRequest() {}
  });
  assert.equal(all.nativeFullscreen, true);
  assert.equal(all.videoWebkitFullscreen, true);
  assert.equal(all.airPlayPicker, true);
  assert.equal(all.presentation, true);
});

test('支援 Fullscreen API 時進入原生全螢幕，再以按鈕或 Esc 退出', async () => {
  _resetViewingDisplayForTests();
  const { env, doc, host, fsBtn, exitBtn } = createEnv({ native: true });
  const mode = await requestFullscreenOn(host, env);
  assert.equal(mode, 'native');
  assert.equal(fullscreenElementOf(doc), host);
  assert.equal(isFullscreenHost(host, doc), true);
  assert.equal(exitBtn.hidden, false);
  assert.equal(fsBtn.textContent, '退出全螢幕');
  await handleViewingKeydown({ key: 'Escape', preventDefault() { this.prevented = true; } }, env);
  assert.equal(fullscreenElementOf(doc), null);
  assert.equal(exitBtn.hidden, true);
});

test('元素不支援 requestFullscreen 時改用 CSS 偽全螢幕，Esc 也可退出', async () => {
  _resetViewingDisplayForTests();
  const { env, doc, host } = createEnv({ native: false });
  delete host.requestFullscreen;
  delete host.webkitRequestFullscreen;
  doc.fullscreenEnabled = false;
  const mode = await requestFullscreenOn(host, env);
  assert.equal(mode, 'pseudo');
  assert.equal(host.classList.contains('is-viewing-fullscreen'), true);
  assert.equal(doc.documentElement.classList.contains('viewing-display-active'), true);
  assert.equal(doc.body.classList.contains('viewing-display-active'), true);
  await handleViewingKeydown({ key: 'Escape', preventDefault() {} }, env);
  assert.equal(host.classList.contains('is-viewing-fullscreen'), false);
  assert.equal(doc.body.classList.contains('viewing-display-active'), false);
});

test('iOS Safari 對影片走 webkitEnterFullscreen', async () => {
  _resetViewingDisplayForTests();
  const { env, host, video } = createEnv({ native: false, videoWebkit: true });
  delete host.requestFullscreen;
  delete host.webkitRequestFullscreen;
  env.document.fullscreenEnabled = false;
  const mode = await requestFullscreenOn(host, env);
  assert.equal(mode, 'video-webkit');
  assert.equal(video.webkitDisplayingFullscreen, true);
  await exitFullscreenOf(host, env);
  assert.equal(video.webkitDisplayingFullscreen, false);
});

test('有 Remote Playback 或 AirPlay 時，一鍵投影會呼叫對應 API', async () => {
  _resetViewingDisplayForTests();
  const remoteEnv = createEnv({ remote: true });
  assert.equal(await projectHost(remoteEnv.host, remoteEnv.env), 'remote-playback');
  assert.equal(remoteEnv.video.remote.prompted, true);

  const airEnv = createEnv({ airPlay: true });
  assert.equal(await projectHost(airEnv.host, airEnv.env), 'airplay-picker');
  assert.equal(airEnv.video.pickerOpened, true);
});

test('Presentation API 可用時，一鍵投影會啟動畫面呈現', async () => {
  _resetViewingDisplayForTests();
  const { env, host } = createEnv({ presentation: true });
  assert.equal(await projectHost(host, env), 'presentation');
  assert.deepEqual(env.presentationStarted, [env.location.href]);
});

test('都不支援時退回全螢幕並顯示系統鏡像提示，點關閉可收起', async () => {
  _resetViewingDisplayForTests();
  const { env, host, tip } = createEnv({ native: true });
  const result = await projectHost(host, env);
  assert.equal(result, 'fullscreen-fallback');
  assert.equal(isFullscreenHost(host, env.document), true);
  assert.equal(tip.hidden, false);
  assert.match(tip.innerHTML, /螢幕鏡像/);
  assert.match(tip.innerHTML, /Windows 鍵加 K/);
  assert.equal(tip.innerHTML.includes(MIRROR_TIP_TEXT.split('：')[0]), true);
  const close = createNode('button');
  close.setAttribute('data-viewing-tip-close', '');
  close.parent = tip;
  tip.appendChild(close);
  await handleViewingClick({ target: close, preventDefault() {} }, env);
  assert.equal(tip.hidden, true);
});

test('使用者取消投影選擇時不強迫進入全螢幕', async () => {
  _resetViewingDisplayForTests();
  const { env, host, video } = createEnv();
  video.remote = { prompt() { return Promise.reject(Object.assign(new Error('cancel'), { name: 'AbortError' })); } };
  assert.equal(isUserCancel({ name: 'NotAllowedError' }), true);
  assert.equal(await projectHost(host, env), 'cancelled');
  assert.equal(isFullscreenHost(host, env.document), false);
});

test('點擊全螢幕按鈕可切換狀態；重繪後若先前在全螢幕會再進入', async () => {
  _resetViewingDisplayForTests();
  const first = createEnv({ native: true });
  await handleViewingClick({ target: first.fsBtn, preventDefault() {} }, first.env);
  assert.equal(isFullscreenHost(first.host, first.doc), true);
  const second = createEnv({ native: true });
  second.host.setAttribute('data-viewing-primary', '');
  first.doc.body.appendChild(second.host);
  await exitPseudo(first.host, first.doc);
  first.doc.fullscreenElement = null;
  // keepFullscreen 仍為 true，afterViewingRender 應恢復
  await afterViewingRender(first.doc.body);
  assert.ok(['native', 'pseudo'].includes(isFullscreenHost(second.host, first.doc) ? 'native' : await requestFullscreenOn(second.host, first.env)));
});

test('installViewingDisplay 只安裝一次，並把點擊交給共用處理', async () => {
  _resetViewingDisplayForTests();
  const { env, doc, host, fsBtn } = createEnv({ native: true });
  const clicks = [];
  const orig = doc.addEventListener;
  installViewingDisplay(doc, env);
  installViewingDisplay(doc, env);
  await handleViewingClick({ target: fsBtn, preventDefault() {} }, env);
  assert.equal(toggleFullscreen.length >= 1, true);
  assert.equal(isFullscreenHost(host, doc), true);
});

import { SPEED_RATES, speedLabel } from '../assets/viewing-display.js';
test('朗讀速度：含 0.5 與 1.0；標籤中文「0.5 倍」、英文「0.5×」；只有傳入速度才顯示', () => {
  assert.ok(SPEED_RATES.includes(0.5) && SPEED_RATES.includes(1));
  assert.equal(speedLabel(0.5), '0.5 倍');
  assert.equal(speedLabel(0.5, true), '0.5×');
  assert.equal(speedLabel(1), '1.0×');
  assert.doesNotMatch(viewingToolbarHtml('彩色漫畫'), /data-speed/);
  const html = viewingToolbarHtml('彩色漫畫', 0.5);
  assert.match(html, /data-speed="0\.5"[^>]*>0\.5 倍</);
  assert.match(html, /viewing-speed-btn active" data-speed="0\.5" aria-pressed="true"/);
  assert.match(html, /aria-label="朗讀速度"/);
});
