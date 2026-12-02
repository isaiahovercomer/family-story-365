#!/usr/bin/env python3
"""Assemble stories/<slug>/story.en.json and stories/index.en.json from translated units.

usage: build-en.py <work-dir>
  <work-dir>/src/<slug>.json      original zh units (from extract.py)
  <work-dir>/final/<slug>.json    translated units (same keys)
  <work-dir>/final/__shared__NN.json  translated shared strings, keyed by index into shared.json
  <work-dir>/final/__index__NN.json   '<slug>.title' / '<slug>.description' for the catalog
Writes (new files only; never touches story.json): stories/<slug>/story.en.json, stories/index.en.json
and scripts/i18n/shared-en.json (zh -> en for repeated strings).
"""
import json, glob, os, sys, re
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
W = sys.argv[1]
PARTIAL = '--partial' in sys.argv
sys.path.insert(0, os.path.dirname(__file__))
CJK = re.compile(r'[\u4e00-\u9fff]')
shared_zh = list(json.load(open(f'{W}/shared.json')))
shared_en = {}
for f in sorted(glob.glob(f'{W}/final/__shared__*.json')):
    for k, v in json.load(open(f)).items(): shared_en[shared_zh[int(k)]] = v
missing = [z for z in shared_zh if z not in shared_en]
assert PARTIAL or not missing, f'{len(missing)} shared strings untranslated'
json.dump(shared_en, open(f'{ROOT}/scripts/i18n/shared-en.json', 'w'), ensure_ascii=False, indent=1)
import importlib.util
spec = importlib.util.spec_from_file_location('extract', f'{os.path.dirname(__file__)}/extract.py')
src_text = open(f'{os.path.dirname(__file__)}/extract.py').read().replace('\nmain()\n', '\n')
ns = {'__file__': f'{os.path.dirname(__file__)}/extract.py', 'sys': sys}
sys.argv = [sys.argv[0], W]
exec(compile(src_text, 'extract.py', 'exec'), ns)
n = 0
for f in sorted(glob.glob(f'{ROOT}/stories/*/story.json')):
    slug = f.split('/')[-2]
    if slug.startswith('_'): continue
    full = ns['story_units'](json.load(open(f)))
    own = json.load(open(f'{W}/final/{slug}.json')) if os.path.exists(f'{W}/final/{slug}.json') else {}
    out = {}; ok = True
    for k, zh in full.items():
        en = own.get(k) or shared_en.get(zh)
        if not en:
            assert PARTIAL, f'{slug}.{k} not translated'; ok = False; break
        assert not CJK.search(en), f'{slug}.{k} has CJK: {en[:40]}'
        out[k] = en
    if not ok: continue
    json.dump(out, open(f.replace('story.json', 'story.en.json'), 'w'), ensure_ascii=False, indent=1)
    n += 1
idx = {}
for f in sorted(glob.glob(f'{W}/final/__index__*.json')):
    for k, v in json.load(open(f)).items():
        slug, field = k.rsplit('.', 1); idx.setdefault(slug, {})[field] = v
json.dump(idx, open(f'{ROOT}/stories/index.en.json', 'w'), ensure_ascii=False, indent=1)
print('wrote', n, 'story.en.json;', len(idx), 'index entries')
