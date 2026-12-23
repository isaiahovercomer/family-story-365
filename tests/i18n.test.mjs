import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LANG_KEY,
  resolveLang,
  cleanLangFromUrl,
  getLang,
  isEn,
  _setLangForTest,
  loadDict,
  t,
  applyStoryEn,
  annotate,
  enUnitName,
  enDayLabel,
  enSourceId,
  enCategory,
  pickEnglishVoice,
  fetchOptionalJson
} from '../assets/i18n.js';
import { faithLines, FaithVoice } from '../assets/faith-reading.js';
import { viewingToolbarHtml, installViewingDisplay, afterViewingRender, SPEED_RATES, speedLabel } from '../assets/viewing-display.js';
import { hasStaticStoryVideo } from '../assets/stop-motion.js';
import vm from 'node:vm';

const realDict = JSON.parse(readFileSync(new URL('../assets/i18n-en.json', import.meta.url), 'utf8'));

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    dump: () => Object.fromEntries(map)
  };
}

test('language resolution uses saved preference and browser languages', () => {
  const empty = makeStorage();
  assert.equal(resolveLang('', empty, {languages: ['zh-TW']}), 'zh');
  assert.equal(resolveLang('', empty, {languages: ['en-US']}), 'en');
  assert.equal(resolveLang('', empty, {languages: ['ja-JP']}), 'en');
  assert.equal(resolveLang('', empty, {languages: ['en-US', 'zh-Hans']}), 'zh-Hans');
  assert.equal(resolveLang('', empty, {language: 'zh'}), 'zh');
  assert.equal(resolveLang('', empty, {languages: ['zh-CN']}), 'zh-Hans');
  assert.equal(resolveLang('', makeStorage({[LANG_KEY]: 'zh'}), {language: 'zh-CN'}), 'zh');
  assert.deepEqual(empty.dump(), {});
  for (const alias of ['zh-Hans', 'zh-CN', 'zh-SG', 'hans', 'CN']) assert.equal(resolveLang('?lang=' + alias, empty), 'zh-Hans');
  for (const alias of ['zh-Hant', 'zh-TW']) assert.equal(resolveLang('?lang=' + alias, empty), 'zh');

  const s1 = makeStorage({ [LANG_KEY]: 'zh' });
  assert.equal(resolveLang('?s=ice-cream-money&lang=en', s1), 'en');
  assert.equal(s1.getItem(LANG_KEY), 'en');

  const s2 = makeStorage({ [LANG_KEY]: 'en' });
  assert.equal(resolveLang('?lang=zh&s=wolf-and-goat', s2), 'zh');
  assert.equal(s2.getItem(LANG_KEY), 'zh');

  const s3 = makeStorage({ [LANG_KEY]: 'en' });
  assert.equal(resolveLang('?lang=fr', s3), 'en');

  const s4 = makeStorage();
  assert.equal(resolveLang('?lang=jp', s4, {languages: ['ja-JP']}), 'en');

  const brokenStorage = {
    getItem() { throw new Error('blocked'); },
    setItem() { throw new Error('blocked'); }
  };
  assert.equal(resolveLang('?lang=en', brokenStorage), 'en');
  assert.equal(resolveLang('', brokenStorage, {languages: ['zh-HK']}), 'zh');
});

test('cleanLangFromUrl strips ?lang while keeping ?s= and hash intact', () => {
  assert.equal(
    cleanLangFromUrl('https://familytime365.pages.dev/story.html?s=ice-cream-money&lang=en#story/comic/2'),
    '/story.html?s=ice-cream-money#story/comic/2'
  );
  assert.equal(
    cleanLangFromUrl('https://familytime365.pages.dev/index.html?lang=zh'),
    '/index.html'
  );
  assert.equal(
    cleanLangFromUrl('https://familytime365.pages.dev/story.html?s=ice-cream-money'),
    null
  );
});

test('t() supports exact dictionary, {n} vars, whitespace preservation, and regex patterns', () => {
  try {
    _setLangForTest('en', {
      exact: {
        '家庭時光365': 'Family Time 365',
        '已讀 {n} / {total} 篇': 'Read {n} of {total} stories'
      },
      patterns: [
        { re: '^第\\s*(\\d+)\\s*篇$', en: 'Story $1' },
        { re: '^第\\s*(\\d+)\\s*頁／共\\s*(\\d+)\\s*頁$', en: 'Page $1 of $2' }
      ]
    });
    assert.equal(getLang(), 'en');
    assert.equal(isEn(), true);
    assert.equal(t('家庭時光365'), 'Family Time 365');
    assert.equal(t('  家庭時光365\n'), '  Family Time 365\n');
    assert.equal(t('已讀 {n} / {total} 篇', { n: 12, total: 365 }), 'Read 12 of 365 stories');
    assert.equal(t('第 7 篇'), 'Story 7');
    assert.equal(t('第 {n} 篇', { n: 9 }), 'Story 9');
    assert.equal(t('第 3 頁／共 6 頁'), 'Page 3 of 6');
    assert.equal(t('未收錄字串'), '未收錄字串');

    // In zh mode, Chinese text stays untouched
    _setLangForTest('zh');
    assert.equal(isEn(), false);
    assert.equal(t('家庭時光365'), '家庭時光365');
    assert.equal(t('已讀 {n} / {total} 篇', { n: 5, total: 365 }), '已讀 5 / 365 篇');
  } finally {
    _setLangForTest('zh', realDict);
  }
});

test('real assets/i18n-en.json translates brand terms, dynamic patterns, and contains zero cross symbols', () => {
  const CROSS_RE = /[\u271d\u271e\u2020\u271a\u271f]|\u5341\u5b57\u67b6/;
  const rawJsonText = readFileSync(new URL('../assets/i18n-en.json', import.meta.url), 'utf8');
  const rawJsText = readFileSync(new URL('../assets/i18n.js', import.meta.url), 'utf8');
  assert.doesNotMatch(rawJsonText, CROSS_RE);
  assert.doesNotMatch(rawJsText, CROSS_RE);

  try {
    _setLangForTest('en', realDict);
    assert.equal(t('家庭時光365'), 'Family Time 365');
    assert.equal(t('台中市召會'), 'The Church in Taichung');
    assert.equal(t('家長共讀指南'), 'Parent Reading Guide');
    assert.equal(t('讀經與禱告'), 'Scripture & Prayer');
    assert.equal(t('0–3 歲'), 'Ages 0–3');
    assert.equal(t('繪本共讀'), 'Picture Book');
    assert.equal(t('故事劇場'), 'Story Theater');
    assert.equal(t('彩色漫畫'), 'Comic');
    assert.equal(t('自主閱讀'), 'Reader');
    assert.equal(t('本篇故事英文版即將推出。'), 'English for this story is coming soon.');
    assert.equal(t('已讀 12 / 365'), 'Read 12 / 365');
    assert.equal(t('第 3 頁／共 6 頁'), 'Page 3 of 6');
    assert.equal(t('真單元第11天'), 'Genuine · Day 11');
    assert.equal(t('性格總覽第1篇'), 'Character Overview · Story 1');
    assert.equal(enUnitName('厚'), 'Magnanimous');
    assert.equal(enDayLabel('明單元第7天'), 'Clear · Day 7');
    assert.equal(enSourceId('真-10'), 'Genuine 10');
  } finally {
    _setLangForTest('zh', realDict);
  }
});

test('applyStoryEn updates nested objects, numeric array indices, scene alt text, and ignores _ keys and missing targets', () => {
  const sample = {
    story: {
      title: '霜淇淋的錢',
      description: '中文簡介',
      verse: '中文經文',
      verseRef: '約壹五20',
      prayer: '中文禱告',
      category: '真・誠實'
    },
    passages: {
      a: { text: '今天，我們一起去遊樂場！', zhuyin: 'ㄐㄧㄣ ㄊㄧㄢ' }
    },
    versions: {
      toddler: {
        label: '親子繪本',
        pages: [
          { scene: 0, title: '一起去玩', passages: ['a'] }
        ]
      },
      theatre: {
        intro: '中文引言',
        pages: []
      }
    },
    learning: {
      toddler: {
        prompts: ['提示一', '提示二', '提示三']
      }
    },
    discussion: {
      question: '中文問題'
    },
    scenes: [
      '<img class="scene" src="./stories/ice-cream-money/crayon-d-01.jpg" alt="一家人一起去遊樂場" loading="eager">'
    ]
  };

  applyStoryEn(sample, {
    _meta: { audioEn: true },
    _comment: 'ignored',
    'story.title': 'The Ice Cream Money',
    'story.description': 'An honest choice about an unpaid ice cream cone.',
    'story.verse': 'And we are in Him who is true.',
    'story.verseRef': '1 John 5:20',
    'story.prayer': 'Lord Jesus, make us honest in heart!',
    'story.category': 'Genuine · Honesty',
    'passages.a.text': 'Today we are going to the amusement park!',
    'versions.toddler.label': 'Picture Book',
    'versions.toddler.pages.0.title': 'Off to Play',
    'versions.theatre.intro': 'Follow the family through the park.',
    'learning.toddler.prompts.2': 'Point to the ice cream cone together.',
    'discussion.question': 'What would you do if nobody noticed?',
    'scenes.0': 'A family visiting the "sunny" park & smiling',
    // Missing targets must be safely ignored without throwing or creating properties
    'story.nonexistentField': 'Should not exist',
    'passages.missing.text': 'Should not exist',
    'versions.toddler.pages.9.title': 'Out of bounds',
    'learning.comic.prompts.0': 'Missing mode',
    'scenes.5': 'Out of bounds scene',
    'scenes.invalid': 'Non-numeric scene index'
  });

  assert.equal(sample._meta, undefined);
  assert.equal(sample._comment, undefined);
  assert.equal(sample.story.title, 'The Ice Cream Money');
  assert.equal(sample.story.verseRef, '1 John 5:20');
  assert.equal(sample.passages.a.text, 'Today we are going to the amusement park!');
  assert.equal(sample.passages.a.zhuyin, 'ㄐㄧㄣ ㄊㄧㄢ');
  assert.equal(sample.versions.toddler.label, 'Picture Book');
  assert.equal(sample.versions.toddler.pages[0].title, 'Off to Play');
  assert.equal(sample.versions.theatre.intro, 'Follow the family through the park.');
  assert.equal(sample.learning.toddler.prompts[0], '提示一');
  assert.equal(sample.learning.toddler.prompts[2], 'Point to the ice cream cone together.');
  assert.equal(sample.discussion.question, 'What would you do if nobody noticed?');
  assert.equal(
    sample.scenes[0],
    '<img class="scene" src="./stories/ice-cream-money/crayon-d-01.jpg" alt="A family visiting the &quot;sunny&quot; park &amp; smiling" loading="eager">'
  );
  assert.equal('nonexistentField' in sample.story, false);
  assert.equal('missing' in sample.passages, false);
  assert.equal('comic' in sample.learning, false);
  assert.equal(sample.scenes.length, 1);
});

test('annotate() renders plain escaped text in EN mode and ruby markup in ZH mode', () => {
  try {
    _setLangForTest('en');
    const enHtml = annotate('誠實 <"Heart"> & Truth', 'ㄔㄥˊ ㄕˊ');
    assert.equal(enHtml, '誠實 &lt;&quot;Heart&quot;&gt; &amp; Truth');
    assert.doesNotMatch(enHtml, /<ruby|<rt/);

    _setLangForTest('zh');
    const zhHtml = annotate('誠實', 'ㄔㄥˊ ㄕˊ');
    assert.match(zhHtml, /<ruby>誠<rp>（<\/rp><rt>ㄔㄥˊ<\/rt><rp>）<\/rp><\/ruby>/);
  } finally {
    _setLangForTest('zh');
  }
});

test('pickEnglishVoice, FaithVoice EN mode, viewingToolbarHtml EN mode, and Cloudflare HTML guard work properly', async () => {
  const chosen = pickEnglishVoice([
    { name: 'Ting-Ting', lang: 'zh-TW', localService: true },
    { name: 'eSpeak English', lang: 'en-GB', localService: true },
    { name: 'Microsoft Ava Online (Natural) - English (United States)', lang: 'en-US', localService: false }
  ]);
  assert.match(chosen.name, /Ava/);
  assert.equal(pickEnglishVoice([{ name: 'Mei-Jia', lang: 'zh-TW' }]), null);

  try {
    _setLangForTest('en', realDict);
    const lines = faithLines({ verse: 'You are the light of the world.', verseRef: 'Matt. 5:14', prayer: 'Lord Jesus, shine in us.' });
    assert.deepEqual(lines, [
      'Let us read the Scripture together.',
      'You are the light of the world.',
      'Matt. 5:14',
      'Let us pray together.',
      'Lord Jesus, shine in us.'
    ]);
    const spoken = [];
    const statuses = [];
    const fv = new FaithVoice(
      { getVoices: () => [{ name: 'Samantha', lang: 'en-US', localService: true }], speak: u => spoken.push(u), cancel() {} },
      text => ({ text }),
      s => statuses.push(s)
    );
    assert.equal(fv.play([...lines], 1.15), true);
    assert.equal(spoken[0].lang, 'en-US');
    assert.equal(spoken[0].rate, 1.15);
    assert.match(statuses.at(-1), /Reading Scripture/);

    const toolbar = viewingToolbarHtml('彩色漫畫');
    assert.match(toolbar, />Full Screen</);
    assert.match(toolbar, />Cast to TV</);
    assert.match(toolbar, /Show Comic in full screen/);
  } finally {
    _setLangForTest('zh', realDict);
    loadDict(realDict);
  }

  // Cloudflare Pages returns HTML with status 200 for missing static JSON paths
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({
      ok: true,
      headers: { get: k => (k === 'content-type' ? 'text/html; charset=utf-8' : null) },
      text: async () => '<!doctype html><html><body>SPA fallback</body></html>'
    });
    assert.equal(await fetchOptionalJson('./stories/missing/story.en.json'), null);
  } finally {
    globalThis.fetch = origFetch;
  }
});

function createBookEnHarness({ hasEn = true, audioEn = false, failMp3 = false } = {}) {
  const nodes = new Map();
  const spoken = [];
  const audios = [];
  const store = new Map([['family-story-365-prefs-v1', JSON.stringify({ fontScale: 1, rate: 1.15, theme: 'day', showRuby: true })]]);

  function node(selector) {
    if (!nodes.has(selector)) {
      nodes.set(selector, {
        innerHTML: '',
        textContent: '',
        hidden: false,
        handlers: {},
        dataset: {},
        style: {},
        classList: { remove() {}, add() {}, toggle() {} },
        addEventListener(type, cb) { this.handlers[type] = cb; },
        focus() { this.focused = true; },
        scrollIntoView() {},
        pause() { this.paused = true; },
        querySelector: node,
        querySelectorAll() { return []; }
      });
    }
    return nodes.get(selector);
  }

  const rawStory = JSON.parse(readFileSync(new URL('../stories/george-and-father/story.json', import.meta.url), 'utf8'));
  const storyData = structuredClone(rawStory);
  if (hasEn) {
    applyStoryEn(storyData, {
      'story.title': 'George and His Father',
      'story.description': 'A father and son learn honesty by the river.',
      'passages.a.text': 'George went fishing with his dad.',
      'passages.b.text': 'They caught a big trout after hours.'
    });
  }

  const source = readFileSync(new URL('../assets/book-experience.js', import.meta.url), 'utf8')
    .replace(/^(?:import[^\n]*\n|await ready;\n)+/, '')
    .split('try {\n  const [sRes, mRes, cRes]')[0];

  class AudioMock {
    constructor(src) {
      this.src = src;
      this.playbackRate = 1;
      audios.push(this);
    }
    play() {
      if (failMp3) return Promise.reject(new Error('404'));
      return Promise.resolve();
    }
    pause() { this.paused = true; }
  }

  class UtteranceMock {
    constructor(text) { this.text = text; }
  }

  const ctx = vm.createContext({
    isEn: () => true,
    t: (s, v) => t(s, v),
    applyStoryEn,
    pickEnglishVoice,
    fetchOptionalJson,
    enSourceId,
    enCategory,
    FaithVoice,
    faithLines,
    hasStaticStoryVideo,
    viewingToolbarHtml,
    installViewingDisplay,
    afterViewingRender,
    SPEED_RATES,
    speedLabel,
    storyData,
    URLSearchParams,
    location: { search: '?s=george-and-father', hash: '' },
    document: {
      title: '',
      hidden: false,
      querySelector: node,
      getElementById: node,
      documentElement: { style: { setProperty() {} }, dataset: {} },
      addEventListener() {}
    },
    window: {
      speechSynthesis: {
        paused: false,
        getVoices: () => [{ name: 'Samantha', lang: 'en-US', localService: true }],
        speak: u => spoken.push(u),
        cancel() { spoken.cancelled = (spoken.cancelled || 0) + 1; },
        resume() {}
      },
      addEventListener() {},
      matchMedia: () => ({ matches: false })
    },
    SpeechSynthesisUtterance: UtteranceMock,
    Audio: AudioMock,
    caches: {},
    localStorage: {
      getItem: k => store.get(k) || null,
      setItem: (k, v) => store.set(k, String(v))
    },
    navigator: {},
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  });

  vm.runInContext(source, ctx);
  vm.runInContext(`data = storyData; hasStoryEn = ${hasEn}; storyAudioEn = ${audioEn}; render();`, ctx);
  return { ctx, nodes, spoken, audios, store, html: () => node('#exp-root').innerHTML, run: code => vm.runInContext(code, ctx) };
}

test('book-experience in EN mode hides video & zhuyin, preserves showRuby pref, shows coming-soon banner when missing, and handles EN audio + TTS fallback', async () => {
  try {
    _setLangForTest('en', realDict);

    // 1. Missing story.en.json shows friendly coming-soon banner
    const missingApp = createBookEnHarness({ hasEn: false });
    assert.match(missingApp.html(), /English for this story is coming soon\./);

    // 2. Present story.en.json: no banner, hides <video> in theatre mode, hides ruby toggles, preserves prefs.showRuby=true
    const enApp = createBookEnHarness({ hasEn: true, audioEn: false });
    assert.doesNotMatch(enApp.html(), /English for this story is coming soon\./);
    assert.equal(enApp.run('showRuby'), false);
    // Changing font size saves prefs without overwriting showRuby=true
    enApp.run('prefs.fontScale = 1.15; savePrefs(prefs);');
    assert.equal(JSON.parse(enApp.store.get('family-story-365-prefs-v1')).showRuby, true);

    enApp.run("activeMode = 'reader'; render();");
    assert.doesNotMatch(enApp.html(), /<ruby>/);
    assert.match(enApp.html(), /id="btn-ruby"[^>]*hidden/);
    assert.match(enApp.html(), /<div class="prefs-group" hidden>\s*<span>ㄅ 注音：/);

    enApp.run("activeMode = 'comic'; render();");
    assert.match(enApp.html(), /id="comic-ruby-btn"[^>]*hidden/);

    // George-and-father has ready Chinese video, which must be hidden in EN mode in favour of audio-stage
    enApp.run("activeMode = 'theatre'; render();");
    assert.doesNotMatch(enApp.html(), /<video\b/);
    assert.match(enApp.html(), /class="audio-stage/);

    // 3. Speech fallback when _meta.audioEn is false: speaks joined English passages with prefs.rate and chains onended
    enApp.run("activeMode = 'toddler'; pageIdx = 0; render();");
    let finished = 0;
    enApp.run("playAudio('toddler-01.mp3', () => { globalThis.__done = true; })");
    await Promise.resolve();
    assert.equal(enApp.audios.length, 0);
    assert.equal(enApp.spoken.length, 1);
    assert.equal(enApp.spoken[0].text, 'George went fishing with his dad.');
    assert.equal(enApp.spoken[0].lang, 'en-US');
    assert.equal(enApp.spoken[0].rate, 1.15);
    // Stale callback protection on stopAudio()
    const firstUtterance = enApp.spoken[0];
    enApp.run('stopAudio()');
    firstUtterance.onend?.();
    assert.equal(enApp.run('Boolean(globalThis.__done)'), false);

    // 4. When _meta.audioEn is true: plays .en.mp3, and falls back to TTS if .en.mp3 fails to load
    const mp3App = createBookEnHarness({ hasEn: true, audioEn: true, failMp3: false });
    const offlineUrls = mp3App.run('collectStoryOfflineUrls()');
    assert.ok(offlineUrls.includes('./stories/george-and-father/story.en.json'));
    assert.ok(offlineUrls.includes('./stories/george-and-father/toddler-01.en.mp3'));
    assert.ok(!offlineUrls.some(u => u.endsWith('.mp4')));

    mp3App.run("playAudio('toddler-01.mp3')");
    assert.equal(mp3App.audios.length, 1);
    assert.equal(mp3App.audios[0].src, './stories/george-and-father/toddler-01.en.mp3');
    mp3App.run('stopAudio()');

    const fallbackApp = createBookEnHarness({ hasEn: true, audioEn: true, failMp3: true });
    fallbackApp.run("playAudio('toddler-01.mp3')");
    await new Promise(r => setImmediate(r));
    assert.equal(fallbackApp.audios[0].src, './stories/george-and-father/toddler-01.en.mp3');
    assert.equal(fallbackApp.spoken.length, 1);
    assert.equal(fallbackApp.spoken[0].text, 'George went fishing with his dad.');
    fallbackApp.run('stopAudio()');
  } finally {
    _setLangForTest('zh', realDict);
  }
});


import {readFileSync as _rf} from 'node:fs';
import _vm from 'node:vm';
test('英文模式：重複的「Scene N／Panel N」標題與單元標題只顯示一次，中文維持原樣', () => {
  const src = _rf(new URL('../assets/book-experience.js', import.meta.url), 'utf8');
  const part = src.slice(src.indexOf('// English mode: story data titles'), src.indexOf('function annotate('));
  const mk = en => {
    const ctx = _vm.createContext({isEn: () => en, esc: String, data: {story: {sourceId: '真-11', category: en ? 'Genuine: Honest' : '真・誠實'}},
      enSourceId: () => 'Genuine 11', enCategory: c => c});
    const fns = _vm.runInContext(part + '\n({titleSuffix, enEyebrow})', ctx); return {data: ctx.data, ...fns};
  };
  const e = mk(true), z = mk(false);
  assert.equal(e.titleSuffix('Panel 3'), '');
  assert.equal(e.titleSuffix('The Sign by the River'), '・The Sign by the River');
  assert.equal(z.titleSuffix('第 3 格'), '・第 3 格');
  assert.equal(e.enEyebrow(), 'Genuine 11 · Honest');
  e.data.story.category = 'Genuine'; assert.equal(e.enEyebrow(), 'Genuine 11');
});

test('簡中初始化載入轉換器，深層轉換不改寫原資料', async () => {
  const previous = {document: globalThis.document, location: globalThis.location};
  const element = () => ({nodeType: 1, children: [], setAttribute() {}, append(child) { this.children.push(child); }, addEventListener() {}});
  try {
    globalThis.location = {search: '?lang=zh-Hans'};
    globalThis.document = {
      readyState: 'complete', documentElement: {}, title: '',
      body: {nodeType: 1, prepend() {}}, getElementById: () => null,
      querySelector: () => null, querySelectorAll: () => [], createElement: element
    };
    const module = await import('../assets/i18n.js?hans-test');
    await module.ready;
    assert.equal(module.isHans(), true);
    assert.equal(globalThis.document.documentElement.lang, 'zh-Hans');
    assert.equal(module.toHans('著名的餧養故事'), '著名的喂养故事');
    const source = {title: '家庭時光', nested: ['故事書', 3]};
    assert.deepEqual(module.hansDeep(source), {title: '家庭时光', nested: ['故事书', 3]});
    assert.equal(source.title, '家庭時光');
  } finally {
    if (previous.document === undefined) delete globalThis.document; else globalThis.document = previous.document;
    if (previous.location === undefined) delete globalThis.location; else globalThis.location = previous.location;
  }
});
