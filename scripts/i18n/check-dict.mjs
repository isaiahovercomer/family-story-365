#!/usr/bin/env node
/**
 * Scan HTML, JS, manifest, and service worker sources for user-facing CJK strings
 * and report any that are not covered by assets/i18n-en.json (exact or patterns).
 *
 * Usage: node scripts/i18n/check-dict.mjs [--strict]
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
const CROSS_RE = /[\u271d\u271e\u2020\u271a\u271f]|\u5341\u5b57\u67b6/;

const dict = JSON.parse(readFileSync(path.join(ROOT, 'assets/i18n-en.json'), 'utf8'));
const exact = dict.exact || {};
const patterns = (dict.patterns || []).map(p => new RegExp(p.re));

const IGNORE_FILES = new Set(['i18n.js', 'reader.js', 'story-loader.js']);
const IGNORE_STRINGS = new Set([
  '中',
  '切換語言 Switch language',
  '切換至英文 (Switch to English)',
  'Switch to Chinese (切換至中文)',
  // Single-character unit seals (displayed alongside unit English names, marked data-no-i18n)
  '性格', '真', '準', '緊', '勤', '大', '細', '穩', '忍', '深', '純', '正', '靜',
  '專', '公', '敞', '親', '熱', '就', '剛', '柔', '順', '苦', '低', '貧', '恆', '難', '壓', '明', '厚', '重'
]);

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function sampleFromTemplate(tpl) {
  let idx = 0;
  return tpl.replace(/\$\{([^}]*)\}/g, (_, expr) => {
    idx++;
    const e = expr.trim();
    if (/^(?:mm|ss)$/.test(e)) return '05';
    if (/time/.test(e)) return '20:30';
    if (/modeLabels|version\.label/.test(e)) return '繪本共讀';
    if (/rank/.test(e)) return '🏆 家庭時光達人';
    if (/unitEn|\ben\b/.test(e)) return 'Genuine';
    if (/unitChar|\bunit\b/.test(e)) return '真';
    if (/dayLabel/.test(e)) return '真單元第1天';
    if (/\bages\b/.test(e)) return '0–12 歲';
    if (/(?:count|Count|length|Idx|idx|remain|failed|dayNum|streak|size|page|Pages|seconds|Clip|\bi\b)/i.test(e)) return String(idx);
    return 'Sample';
  });
}

function isCovered(raw) {
  const s = decodeEntities(raw.trim());
  if (!s || !CJK_RE.test(s)) return true;
  if (IGNORE_STRINGS.has(s) || IGNORE_STRINGS.has(raw.trim())) return true;
  if (Object.prototype.hasOwnProperty.call(exact, s) || Object.prototype.hasOwnProperty.call(exact, raw.trim())) {
    return true;
  }
  const sampled = sampleFromTemplate(s);
  if (!CJK_RE.test(sampled)) return true;
  for (const re of patterns) {
    if (re.test(s) || re.test(sampled)) return true;
  }
  return false;
}

function stripComments(src, ext) {
  if (ext === '.html') {
    return src
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  }
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

function extractFromHtmlFragment(html) {
  const out = new Set();
  for (const m of html.matchAll(/\b(?:aria-label|title|placeholder|alt|content)=["']([^"']+)["']/gi)) {
    if (CJK_RE.test(m[1])) out.add(m[1].trim());
  }
  const noScript = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  for (const m of noScript.matchAll(/>([^<]+)</g)) {
    const t = m[1].trim();
    if (t && CJK_RE.test(t)) out.add(t);
  }
  return [...out];
}

function extractFromJs(src) {
  const clean = stripComments(src, '.js');
  const out = new Set();

  // Single and double quoted string literals (handles strings outside or inside expressions)
  for (const m of clean.matchAll(/(["'])(?:\\.|(?!\1)[^\r\n])*\1/g)) {
    const inner = m[0].slice(1, -1);
    if (!CJK_RE.test(inner)) continue;
    if (/^(?:SUMMARY:|DESCRIPTION:)/.test(inner)) continue;
    if (/<[a-zA-Z/]/.test(inner)) {
      for (const s of extractFromHtmlFragment(inner)) out.add(s);
    } else {
      out.add(inner.trim());
    }
  }

  // Template literals
  for (const m of clean.matchAll(/`([\s\S]*?)`/g)) {
    const body = m[1];
    if (!CJK_RE.test(body)) continue;
    if (/<[a-zA-Z/]/.test(body)) {
      // Mask ${...} blocks that contain '>' or '<' before tag splitting
      const masked = body.replace(/\$\{[^{}]*\}/g, sub => (/[<>]/.test(sub) ? 'Sample' : sub));
      for (const s of extractFromHtmlFragment(masked)) {
        if (!/^\$\{[^{}]*\}$/.test(s)) out.add(s);
      }
    } else {
      out.add(body.trim());
    }
  }
  return [...out];
}

const htmlFiles = ['index.html', 'story.html', 'book.html'].map(f => path.join(ROOT, f));
const jsFiles = [
  ...readdirSync(path.join(ROOT, 'assets'))
    .filter(f => f.endsWith('.js') && !IGNORE_FILES.has(f))
    .map(f => path.join(ROOT, 'assets', f)),
  path.join(ROOT, 'sw.js')
];
const manifestFile = path.join(ROOT, 'manifest.webmanifest');

const missing = [];

for (const file of htmlFiles) {
  const rel = path.relative(ROOT, file);
  for (const s of extractFromHtmlFragment(stripComments(readFileSync(file, 'utf8'), '.html'))) {
    if (!isCovered(s)) missing.push({ file: rel, text: s });
  }
}

for (const file of jsFiles) {
  const rel = path.relative(ROOT, file);
  for (const s of extractFromJs(readFileSync(file, 'utf8'))) {
    if (!isCovered(s)) missing.push({ file: rel, text: s });
  }
}

const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
for (const key of ['name', 'short_name', 'description']) {
  if (manifest[key] && !isCovered(manifest[key])) {
    missing.push({ file: 'manifest.webmanifest', text: manifest[key] });
  }
}

const crossHits = [];
for (const [k, v] of Object.entries(exact)) {
  if (CROSS_RE.test(k) || CROSS_RE.test(v)) crossHits.push(`exact: ${k} -> ${v}`);
}
for (const p of dict.patterns || []) {
  if (CROSS_RE.test(p.re) || CROSS_RE.test(p.en)) crossHits.push(`pattern: ${p.re} -> ${p.en}`);
}

if (crossHits.length) {
  console.error('❌ Forbidden symbol found in dictionary:', crossHits);
  process.exitCode = 1;
}

if (!missing.length) {
  console.log(`✅ All scanned UI CJK strings are covered (${Object.keys(exact).length} exact entries, ${patterns.length} patterns).`);
} else {
  console.log(`Found ${missing.length} potentially uncovered CJK string(s):`);
  for (const item of missing) {
    console.log(`  [${item.file}] ${JSON.stringify(item.text)}`);
  }
  if (process.argv.includes('--strict')) process.exitCode = 1;
}
