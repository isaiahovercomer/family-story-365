import {isEn, pickEnglishVoice} from './i18n.js';

// Shared ending: preserve the source scripture and prayer verbatim.
export function faithLines(story, part = 'all') {
  const en = typeof isEn === 'function' && isEn();
  const lines = [];
  if (part !== 'prayer' && story.verse) {
    lines.push(en ? 'Let us read the Scripture together.' : '一起讀經。', story.verse, ...(story.verseRef ? [story.verseRef] : []));
  }
  if (part !== 'verse' && story.prayer) {
    lines.push(en ? 'Let us pray together.' : '一起禱告。', story.prayer);
  }
  return lines;
}

export class FaithVoice {
  constructor(engine, createUtterance, status) {
    this.engine = engine; this.create = createUtterance; this.status = status;
    this.generation = 0; this.active = false;
  }
  stop() {
    this.generation++;
    if (this.active) this.engine?.cancel();
    this.active = false; this.current = null;
  }
  play(lines, rate = 1) {
    this.stop();
    const getRate = typeof rate === 'function' ? rate : () => rate;
    const en = typeof isEn === 'function' && isEn();
    if (en) {
      if (!lines.length) {
        this.status('No Scripture or prayer text is available for this story yet.');
        return false;
      }
      if (!this.engine || typeof this.engine.speak !== 'function') {
        this.status('No voice is available on this device yet. Parents can read the Scripture and prayer aloud together below.');
        return false;
      }
      const available = this.engine.getVoices?.() || [];
      const voice = pickEnglishVoice(available);
      if (available.length > 0 && !voice) {
        this.status('No English voice was found on this device. Parents can read the Scripture and prayer aloud together below.');
        return false;
      }
      const generation = this.generation;
      this.active = true;
      if (this.engine.paused) this.engine.resume?.();
      const next = () => {
        if (generation !== this.generation) return;
        const text = lines.shift();
        if (!text) {
          this.active = false; this.current = null;
          this.status('Finished reading. Take a quiet moment together, or pray in your own words.');
          return;
        }
        const u = this.create(text);
        if (voice) u.voice = voice;
        u.lang = voice?.lang || 'en-US';
        u.rate = getRate();
        u.onend = next;
        u.onerror = ev => {
          if (generation !== this.generation) return;
          if (ev?.error === 'canceled' || ev?.error === 'interrupted') return;
          this.stop();
          this.status('Read-aloud stopped early — tap Read again, or read together aloud.');
        };
        this.current = u;
        this.status('Reading Scripture & Prayer aloud…');
        try { this.engine.speak(u); } catch { u.onerror(); }
      };
      next();
      return true;
    }

    const voice = (this.engine?.getVoices() || []).filter(v => v.localService && /^zh[-_]/i.test(v.lang))
      .sort((a, b) => Number(/TW/i.test(b.lang)) - Number(/TW/i.test(a.lang)))[0];
    if (!voice) {
      this.status('這台裝置尚無可用的本機中文語音。請先安裝中文語音，或由家長陪孩子讀下方經文與禱告。');
      return false;
    }
    if (!lines.length) { this.status('這篇尚未提供經文或禱告文字。'); return false; }
    const generation = this.generation;
    this.active = true;
    if (this.engine.paused) this.engine.resume();
    const next = () => {
      if (generation !== this.generation) return;
      const text = lines.shift();
      if (!text) { this.active = false; this.current = null; this.status('朗讀完成。留一點安靜的時間，也可以用自己的話禱告。'); return; }
      const u = this.create(text);
      u.voice = voice; u.lang = voice.lang; u.rate = getRate();
      u.onend = next;
      u.onerror = () => {
        if (generation !== this.generation) return;
        this.stop(); this.status('朗讀未完成，請再按一次朗讀，或由家長帶讀。');
      };
      this.current = u;
      this.status('正在朗讀經文與禱告（裝置本機中文語音）…');
      try { this.engine.speak(u); } catch { u.onerror(); }
    };
    next(); return true;
  }
}
