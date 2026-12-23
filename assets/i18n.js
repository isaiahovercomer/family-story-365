// Family Time 365 — English UI (i18n) module
export const LANG_KEY = 'family-story-365-lang';

export const UNIT_EN = {
  性格: 'Character',
  真: 'Genuine', 準: 'Exact', 緊: 'Strict',
  勤: 'Diligent', 大: 'Broad', 細: 'Fine',
  穩: 'Stable', 忍: 'Patient', 深: 'Deep',
  純: 'Pure', 正: 'Just', 靜: 'Calm',
  專: 'Single', 公: 'Corporate', 敞: 'Open',
  親: 'Affectionate', 熱: 'Ardent', 就: 'Accommodating',
  剛: 'Strong', 柔: 'Pliant', 順: 'Submissive',
  苦: 'Suffering', 低: 'Lowly', 貧: 'Poor',
  恆: 'Steadfast', 難: 'Enduring', 壓: 'Bearing',
  明: 'Clear', 厚: 'Magnanimous', 重: 'Grave'
};

const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const SKIP_TEXT_PARENTS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE']);
const TRANSLATABLE_ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
const BUTTON_INPUT_TYPES = new Set(['button', 'submit', 'reset']);
const TRANSLATABLE_META_NAMES = new Set([
  'description',
  'apple-mobile-web-app-title',
  'twitter:title',
  'twitter:description',
  'twitter:image:alt'
]);
const TRANSLATABLE_META_PROPS = new Set([
  'og:site_name',
  'og:title',
  'og:description',
  'og:image:alt'
]);

function normalizeLang(value) {
  const lang = typeof value === 'string' ? value.toLowerCase() : '';
  if (lang === 'en') return 'en';
  if (['zh', 'zh-hant', 'zh-tw'].includes(lang)) return 'zh';
  if (['zh-hans', 'zh-cn', 'zh-sg', 'hans', 'cn'].includes(lang)) return 'zh-Hans';
  return null;
}

export function resolveLang(search = '', storage = null, browser = typeof document !== 'undefined' && typeof navigator !== 'undefined' ? navigator : {language: 'zh'}) {
  try {
    const q = normalizeLang(new URLSearchParams(search || '').get('lang'));
    if (q) {
      try { storage?.setItem?.(LANG_KEY, q); } catch { /* storage unavailable */ }
      return q;
    }
  } catch { /* malformed query */ }
  try {
    const saved = storage?.getItem?.(LANG_KEY);
    if (['zh', 'zh-Hans', 'en'].includes(saved)) return saved;
  } catch { /* storage unavailable */ }
  const languages = browser?.languages?.length ? browser.languages : [browser?.language];
  const chinese = languages.find(lang => typeof lang === 'string' && /^zh(?:-|$)/i.test(lang));
  if (!chinese) return 'en';
  return /^zh-(?:hans|cn|sg)(?:-|$)/i.test(chinese) ? 'zh-Hans' : 'zh';
}

export function cleanLangFromUrl(href) {
  try {
    const url = new URL(href, 'https://example.local');
    if (!url.searchParams.has('lang')) return null;
    url.searchParams.delete('lang');
    return url.pathname + url.search + url.hash;
  } catch {
    return null;
  }
}

let currentLang = resolveLang(
  typeof location !== 'undefined' ? location.search : '',
  typeof localStorage !== 'undefined' ? localStorage : null
);
let debugMode = typeof location !== 'undefined' && (() => {
  try { return new URLSearchParams(location.search || '').has('i18nDebug'); }
  catch { return false; }
})();

let dict = { exact: {}, patterns: [] };
let compiledPatterns = [];
const debugLogged = new Set();

export function getLang() {
  return currentLang;
}

export function isEn() {
  return currentLang === 'en';
}

export function isHans() { return currentLang === 'zh-Hans'; }

let hansConverter = null;
export function toHans(value) {
  return isHans() && hansConverter && typeof value === 'string' ? hansConverter(value).replace(/餧/g, '喂') : value;
}
export function hansDeep(value) {
  if (typeof value === 'string') return toHans(value);
  if (Array.isArray(value)) return value.map(hansDeep);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, hansDeep(v)]));
  return value;
}

export function loadDict(raw) {
  const exact = raw && typeof raw.exact === 'object' && !Array.isArray(raw.exact) ? raw.exact : {};
  const patterns = Array.isArray(raw?.patterns) ? raw.patterns : [];
  dict = { exact, patterns };
  compiledPatterns = patterns
    .filter(p => p && typeof p.re === 'string' && typeof p.en === 'string')
    .map(p => ({ re: new RegExp(p.re), en: p.en }));
}

export function _setLangForTest(lang, customDict = null) {
  currentLang = normalizeLang(lang) || 'zh';
  if (customDict) loadDict(customDict);
}

export function setLang(l) {
  const next = normalizeLang(l) || 'zh';
  if (next === currentLang) return;
  currentLang = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LANG_KEY, next);
  } catch { /* ignore */ }
  if (typeof location !== 'undefined') {
    const cleaned = cleanLangFromUrl(location.href);
    if (cleaned !== null) {
      if (typeof history !== 'undefined' && typeof history.replaceState === 'function') {
        try { history.replaceState(null, '', cleaned); } catch { /* ignore */ }
      } else if (typeof location.replace === 'function') {
        location.replace(cleaned);
        return;
      }
    }
    location.reload?.();
  }
}

function interpolate(str, vars) {
  if (!vars || typeof vars !== 'object') return str;
  return String(str).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(vars, key) && vars[key] !== undefined && vars[key] !== null
      ? String(vars[key])
      : match
  );
}

export function translateRaw(str) {
  if (typeof str !== 'string' || !str) return str;
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(str);
  if (!match) return str;
  const [, lead, core, trail] = match;
  if (!core) return str;
  if (Object.prototype.hasOwnProperty.call(dict.exact, core)) {
    return lead + dict.exact[core] + trail;
  }
  for (const { re, en } of compiledPatterns) {
    if (re.test(core)) {
      return lead + core.replace(re, en) + trail;
    }
  }
  if (debugMode && CJK_RE.test(core) && !debugLogged.has(core)) {
    debugLogged.add(core);
    console.debug('[i18n] unmatched:', core);
  }
  return str;
}

export function t(zh, vars) {
  if (typeof zh !== 'string') return '';
  if (currentLang !== 'en') {
    return toHans(vars ? interpolate(zh, vars) : zh);
  }
  const match = /^(\s*)([\s\S]*?)(\s*)$/.exec(zh);
  const core = match ? match[2] : zh;
  if (core && Object.prototype.hasOwnProperty.call(dict.exact, core)) {
    const translated = match[1] + dict.exact[core] + match[3];
    return vars ? interpolate(translated, vars) : translated;
  }
  const withVars = vars ? interpolate(zh, vars) : zh;
  return translateRaw(withVars);
}

export function enUnitName(unit) {
  if (!unit) return '';
  return UNIT_EN[unit] || String(unit);
}

export function enDayLabel(label) {
  if (!label) return '';
  const str = String(label).trim();
  const unitMatch = /^(.+?)單元第\s*(\d+)\s*天$/.exec(str);
  if (unitMatch) return `${enUnitName(unitMatch[1])} · Day ${unitMatch[2]}`;
  const charMatch = /^性格總覽第\s*(\d+)\s*篇$/.exec(str);
  if (charMatch) return `Character Overview · Story ${charMatch[1]}`;
  return translateRaw(str);
}

export function enSourceId(sourceId) {
  if (!sourceId) return '';
  const str = String(sourceId).trim();
  const m = /^(.+?)-(\d+)$/.exec(str);
  if (m && UNIT_EN[m[1]]) return `${UNIT_EN[m[1]]} ${Number(m[2])}`;
  return str;
}

export function enCategory(category) {
  if (!category) return '';
  const str = String(category).trim();
  if (!CJK_RE.test(str)) return str;
  const parts = str.split(/[・·]/).map(s => s.trim()).filter(Boolean);
  if (parts.length === 2 && UNIT_EN[parts[0]]) {
    const first = UNIT_EN[parts[0]];
    const second = UNIT_EN[parts[1]] || (CJK_RE.test(parts[1]) ? translateRaw(parts[1]) : parts[1]);
    if (!second || second.toLowerCase() === first.toLowerCase() || CJK_RE.test(second)) return first;
    return `${first} · ${second}`;
  }
  return translateRaw(str);
}

export function escHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function escAttr(value) {
  return String(value).replace(/[&<>"]/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
  })[ch]);
}

export function annotate(text, zhuyin = '', forceEn = isEn()) {
  if (forceEn) return escHtml(text);
  const sounds = String(zhuyin || '').trim().split(/\s+/).filter(Boolean);
  let i = 0;
  return [...String(text)].map(ch => {
    const s = /\p{Script=Han}/u.test(ch) ? (sounds[i++] || '') : '';
    return s ? `<ruby>${escHtml(ch)}<rp>（</rp><rt>${escHtml(s)}</rt><rp>）</rp></ruby>` : escHtml(ch);
  }).join('');
}

const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function applyStoryEn(data, map) {
  if (!data || typeof data !== 'object' || !map || typeof map !== 'object' || Array.isArray(map)) {
    return data;
  }
  for (const [key, val] of Object.entries(map)) {
    if (!key || key.startsWith('_') || typeof val !== 'string') continue;
    const parts = key.split('.');
    if (parts.some(p => !p || UNSAFE_KEYS.has(p))) continue;

    if (parts.length === 2 && parts[0] === 'scenes' && /^\d+$/.test(parts[1])) {
      const idx = Number(parts[1]);
      if (Array.isArray(data.scenes) && idx >= 0 && idx < data.scenes.length && typeof data.scenes[idx] === 'string') {
        const safeAlt = escAttr(val);
        if (/\balt="[^"]*"/.test(data.scenes[idx])) {
          data.scenes[idx] = data.scenes[idx].replace(/\balt="[^"]*"/, `alt="${safeAlt}"`);
        } else if (/\baria-label="[^"]*"/.test(data.scenes[idx])) {
          data.scenes[idx] = data.scenes[idx].replace(/\baria-label="[^"]*"/, `aria-label="${safeAlt}"`);
        }
      }
      continue;
    }

    let cur = data;
    let ok = true;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i];
      if (cur == null || typeof cur !== 'object') { ok = false; break; }
      if (Array.isArray(cur)) {
        if (!/^\d+$/.test(seg)) { ok = false; break; }
        const idx = Number(seg);
        if (idx < 0 || idx >= cur.length) { ok = false; break; }
        cur = cur[idx];
      } else {
        if (!Object.prototype.hasOwnProperty.call(cur, seg)) { ok = false; break; }
        cur = cur[seg];
      }
    }
    if (!ok || cur == null || typeof cur !== 'object') continue;

    const last = parts[parts.length - 1];
    if (Array.isArray(cur)) {
      if (!/^\d+$/.test(last)) continue;
      const idx = Number(last);
      if (idx >= 0 && idx < cur.length) cur[idx] = val;
    } else if (Object.prototype.hasOwnProperty.call(cur, last)) {
      cur[last] = val;
    }
  }
  return data;
}

const PREFERRED_VOICE_NAMES = [
  /Ava/i,
  /Aria/i,
  /Jenny/i,
  /Samantha/i,
  /Google US English/i,
  /Natural/i,
  /Neural/i
];

export function pickEnglishVoice(voices = []) {
  if (!Array.isArray(voices) || !voices.length) return null;
  const enVoices = voices.filter(v => v && typeof v.lang === 'string' && /^en(?:[-_]|$)/i.test(v.lang));
  if (!enVoices.length) return null;

  const scoreVoice = v => {
    let score = 0;
    const name = String(v.name || '');
    for (let i = 0; i < PREFERRED_VOICE_NAMES.length; i++) {
      if (PREFERRED_VOICE_NAMES[i].test(name)) {
        score += 100 + (PREFERRED_VOICE_NAMES.length - i);
        break;
      }
    }
    if (/^en[-_]US/i.test(v.lang)) score += 20;
    else if (/^en[-_]GB/i.test(v.lang)) score += 10;
    else score += 5;
    return score;
  };

  return [...enVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
}

export async function fetchOptionalJson(url, options = { cache: 'no-cache' }) {
  if (typeof fetch !== 'function') return null;
  try {
    const res = await fetch(url, options);
    if (!res || !res.ok) return null;
    const ct = res.headers?.get?.('content-type') || '';
    if (/text\/html/i.test(ct)) return null;
    if (typeof res.text === 'function') {
      const text = (await res.text()).trim();
      if (!text || text.startsWith('<')) return null;
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' ? parsed : null;
    }
    if (typeof res.json === 'function') {
      const parsed = await res.json();
      return parsed && typeof parsed === 'object' ? parsed : null;
    }
    return null;
  } catch {
    return null;
  }
}

function isNoI18n(el) {
  let cur = el;
  while (cur && cur.nodeType === 1) {
    if (cur.hasAttribute?.('data-no-i18n')) return true;
    cur = cur.parentElement;
  }
  return false;
}

function translateTextNode(node) {
  if (!node || node.nodeType !== 3) return;
  const parent = node.parentElement;
  if (!parent) return;
  if (SKIP_TEXT_PARENTS.has(parent.tagName)) return;
  if (isNoI18n(parent)) return;
  if (isHans() && (parent.tagName === 'RT' || parent.tagName === 'RP')) return;
  if (isHans() && parent.tagName === 'RUBY') {
    const siblings = Array.from(parent.parentNode?.childNodes || []);
    const index = siblings.indexOf(parent);
    let first = index, last = index;
    while (first > 0 && siblings[first - 1].nodeName === 'RUBY') first--;
    while (last + 1 < siblings.length && siblings[last + 1].nodeName === 'RUBY') last++;
    const bases = siblings.slice(first, last + 1).flatMap(r => Array.from(r.childNodes).filter(n => n.nodeType === 3));
    const converted = Array.from(toHans(bases.map(n => n.nodeValue).join('')));
    let offset = 0;
    for (const base of bases) {
      const length = Array.from(base.nodeValue).length;
      const next = converted.slice(offset, offset + length).join('');
      if (next !== base.nodeValue) base.nodeValue = next;
      offset += length;
    }
    return;
  }
  const cur = node.nodeValue;
  if (!cur || !CJK_RE.test(cur)) return;
  const next = isHans() ? toHans(cur) : translateRaw(cur);
  if (next !== cur) node.nodeValue = next;
}

function isTranslatableMeta(el) {
  if (!el || el.tagName !== 'META') return false;
  const name = (el.getAttribute('name') || '').toLowerCase();
  if (TRANSLATABLE_META_NAMES.has(name)) return true;
  const prop = (el.getAttribute('property') || '').toLowerCase();
  return TRANSLATABLE_META_PROPS.has(prop);
}

const preparedTracks = new WeakSet();
function setupHansTrack(element) {
  if (element.label === '繁體中文') element.label = '简体中文';
  if (preparedTracks.has(element)) return;
  preparedTracks.add(element);
  const convertCues = () => {
    try {
      for (const cue of element.track?.cues || []) {
        const next = toHans(cue.text);
        if (next !== cue.text) cue.text = next;
      }
    } catch { /* inaccessible or unavailable captions */ }
  };
  element.addEventListener('load', convertCues);
  convertCues();
}

function translateElementAttrs(el) {
  if (!el || el.nodeType !== 1 || isNoI18n(el)) return;
  if (isHans() && el.tagName === 'TRACK') setupHansTrack(el);
  for (const attr of TRANSLATABLE_ATTRS) {
    if (!el.hasAttribute?.(attr)) continue;
    const val = el.getAttribute(attr);
    if (val && CJK_RE.test(val)) {
      const next = isHans() ? toHans(val) : translateRaw(val);
      if (next !== val) el.setAttribute(attr, next);
    }
  }
  if (el.tagName === 'INPUT' && BUTTON_INPUT_TYPES.has((el.getAttribute('type') || '').toLowerCase())) {
    const val = el.getAttribute('value');
    if (val && CJK_RE.test(val)) {
      const next = isHans() ? toHans(val) : translateRaw(val);
      if (next !== val) el.setAttribute('value', next);
    }
  } else if (isTranslatableMeta(el)) {
    const val = el.getAttribute('content');
    if (val && CJK_RE.test(val)) {
      const next = isHans() ? toHans(val) : translateRaw(val);
      if (next !== val) el.setAttribute('content', next);
    }
  }
}

export function translateSubtree(root) {
  if (!root || currentLang !== 'en' && !isHans()) return;
  if (root.nodeType === 3) {
    translateTextNode(root);
    return;
  }
  if (root.nodeType === 1) {
    if (isNoI18n(root)) return;
    translateElementAttrs(root);
    if (SKIP_TEXT_PARENTS.has(root.tagName)) return;
  }
  const doc = root.ownerDocument || (root.nodeType === 9 ? root : null);
  if (doc?.createTreeWalker) {
    const walker = doc.createTreeWalker(root, 5 /* NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT */);
    let n = walker.nextNode();
    while (n) {
      if (n.nodeType === 1) translateElementAttrs(n);
      else if (n.nodeType === 3) translateTextNode(n);
      n = walker.nextNode();
    }
  }
}

function translateDocumentMeta(doc) {
  if (!doc || currentLang !== 'en' && !isHans()) return;
  if (doc.title && CJK_RE.test(doc.title)) {
    const nextTitle = isHans() ? toHans(doc.title) : translateRaw(doc.title);
    if (nextTitle !== doc.title) doc.title = nextTitle;
  }
  doc.querySelectorAll?.('meta').forEach(meta => {
    if (isTranslatableMeta(meta)) translateElementAttrs(meta);
  });
}

export function injectLangToggle(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.body || doc.getElementById?.('lang-toggle')) return;
  const btn = doc.createElement('div');
  btn.id = 'lang-toggle';
  btn.className = 'lang-toggle lang-toggle-pill';
  btn.setAttribute('data-no-i18n', '');
  btn.setAttribute('role', 'group');
  btn.setAttribute('aria-label', '選擇語言 / Language');
  for (const [lang, label] of [['zh', '繁中'], ['zh-Hans', '簡中'], ['en', 'EN']]) {
    const option = doc.createElement('button');
    option.type = 'button';
    option.className = `lang-opt${getLang() === lang ? ' is-active' : ''}`;
    option.setAttribute('aria-pressed', String(getLang() === lang));
    option.textContent = label;
    option.addEventListener('click', () => setLang(lang));
    btn.append(option);
  }

  const header = doc.querySelector?.('.header');
  if (header) {
    header.append(btn);
  } else {
    const wrap = doc.createElement('div');
    wrap.className = 'lang-toggle-floating';
    wrap.setAttribute('data-no-i18n', '');
    wrap.append(btn);
    doc.body.prepend(wrap);
  }
}

function startObserver(doc) {
  if (typeof MutationObserver === 'undefined' || !doc?.documentElement) return;
  const observer = new MutationObserver(mutations => {
    for (const m of mutations) {
      if (m.type === 'characterData') {
        if (m.target?.parentElement?.tagName === 'TITLE') {
          translateDocumentMeta(doc);
        } else {
          translateTextNode(m.target);
        }
      } else if (m.type === 'attributes') {
        translateElementAttrs(m.target);
      } else if (m.type === 'childList') {
        if (m.target?.tagName === 'TITLE') {
          translateDocumentMeta(doc);
          continue;
        }
        for (const node of m.addedNodes) {
          if (node.nodeType === 3) translateTextNode(node);
          else if (node.nodeType === 1) {
            if (node.tagName === 'TITLE') translateDocumentMeta(doc);
            else translateSubtree(node);
          }
        }
      }
    }
  });
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...TRANSLATABLE_ATTRS, 'value', 'content']
  });
}

async function initBrowserI18n() {
  if (typeof document === 'undefined') return;
  if (isHans()) {
    try {
      const mod = await import('./vendor/opencc-t2cn.js');
      hansConverter = mod.Converter({ from: 'tw', to: 'cn' });
    } catch { currentLang = 'zh'; }
  }
  if (document.documentElement) document.documentElement.lang = isEn() ? 'en' : isHans() ? 'zh-Hans' : 'zh-Hant';
  if (!isEn() && !isHans()) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => injectLangToggle(document), {once: true});
    else injectLangToggle(document);
    return;
  }
  if (isEn()) {
    const dictData = await fetchOptionalJson('./assets/i18n-en.json', { cache: 'no-cache' });
    if (dictData) loadDict(dictData);
  }

  const applyInitial = () => {
    injectLangToggle(document);
    translateDocumentMeta(document);
    if (document.body) translateSubtree(document.body);
    startObserver(document);
  };

  if (document.readyState === 'loading') {
    await new Promise(resolve => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
  }
  applyInitial();
}

export const ready = initBrowserI18n();
