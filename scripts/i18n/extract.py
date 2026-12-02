#!/usr/bin/env python3
"""Extract user-visible Chinese strings from every stories/*/story.json.

Output (JSON, all keys are stable dotted paths):
  <work>/src/<slug>.json    story-specific strings   {key: zh}
  <work>/shared.json        strings that repeat across stories (translated once) {zh: ""}
Zhuyin, internal notes (productionNote/narrationNote/kitNote/artwork.note) and the
unused `original` field are skipped. Scene entries are reduced to their alt text.
"""
import json, glob, os, re, sys, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
WORK = sys.argv[1] if len(sys.argv) > 1 else '/workspace/fs365-i18n-work'
CJK = re.compile(r'[\u4e00-\u9fff]')
SKIP_TOP = {'media', 'audio', 'videoStatus', 'productionNote', 'narrationNote', 'kitNote', 'artwork'}
SKIP_STORY = {'original', 'sourceURL', 'id', 'sourceId', 'source', 'published'}

def flat(o, p=''):
    if isinstance(o, str): yield p, o
    elif isinstance(o, dict):
        for k, v in o.items(): yield from flat(v, f'{p}.{k}' if p else k)
    elif isinstance(o, list):
        for i, v in enumerate(o): yield from flat(v, f'{p}.{i}')

def story_units(d):
    out = {}
    for k, v in flat({kk: vv for kk, vv in d.items() if kk not in SKIP_TOP}):
        parts = k.split('.')
        if parts[0] == 'passages' and parts[-1] == 'zhuyin': continue
        if parts[0] == 'story' and parts[1] in SKIP_STORY: continue
        if parts[0] == 'scenes':
            m = re.search(r'alt="([^"]*)"', v)
            if m and CJK.search(m.group(1)): out[k] = m.group(1)
            continue
        if CJK.search(v): out[k] = v
    return out

def main():
    os.makedirs(f'{WORK}/src', exist_ok=True)
    allu = {}
    for f in sorted(glob.glob(f'{ROOT}/stories/*/story.json')):
        slug = f.split('/')[-2]
        if slug.startswith('_'): continue
        allu[slug] = story_units(json.load(open(f)))
    cnt = collections.Counter(v for u in allu.values() for v in u.values())
    shared = {zh for zh, c in cnt.items() if c >= 3}
    json.dump({zh: '' for zh in sorted(shared)}, open(f'{WORK}/shared.json', 'w'), ensure_ascii=False, indent=1)
    tot_own = tot_shared = 0
    for slug, u in allu.items():
        own = {k: v for k, v in u.items() if v not in shared}
        tot_own += sum(len(v) for v in own.values())
        json.dump(own, open(f'{WORK}/src/{slug}.json', 'w'), ensure_ascii=False, indent=1)
    tot_shared = sum(len(z) for z in shared)
    print(f'stories={len(allu)} unique-shared={len(shared)} shared_chars={tot_shared} own_chars={tot_own}')
main()
