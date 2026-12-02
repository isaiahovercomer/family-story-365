#!/usr/bin/env python3
"""List Chinese UI strings in html/js/webmanifest so they can be translated into assets/i18n-en.json."""
import re, json, glob, sys
ROOT = __file__.rsplit('/scripts/', 1)[0]
files = glob.glob(f'{ROOT}/*.html') + glob.glob(f'{ROOT}/assets/*.js') + [f'{ROOT}/manifest.webmanifest', f'{ROOT}/sw.js']
CJK = re.compile(r'[\u4e00-\u9fff]')
found = {}
for f in files:
    if f.endswith('reader.js'): pass
    src = open(f, encoding='utf-8').read()
    src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)
    src = re.sub(r'<!--.*?-->', '', src, flags=re.S)
    src = re.sub(r'(?m)^\s*//.*$', '', src)
    for m in re.finditer(r'[^<>`"\'\n]*[\u4e00-\u9fff][^<>`"\'\n]*', src):
        s = m.group(0).strip()
        s = re.sub(r'\$\{[^}]*\}', '{}', s)
        if s and CJK.search(s): found.setdefault(s, set()).add(f.split('/')[-1])
out = {k: sorted(v) for k, v in sorted(found.items())}
json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else '/dev/stdout', 'w'), ensure_ascii=False, indent=1)
print(len(out), file=sys.stderr)
