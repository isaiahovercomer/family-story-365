#!/usr/bin/env python3
"""Generate English narration MP3s (new files only, never overwrites) with edge-tts.

For every stories/<slug>/narration-assets.json page `<id>` (e.g. theatre-03) writes
stories/<slug>/<id>.en.mp3 from the English passage text (story.en.json), and
stories/<slug>/narration-assets.en.json (page durations for theatre timing).
usage: make-audio.py [--slugs a,b] [--jobs 6] [--voice en-US-AvaNeural] [--rate -6%]
Needs: edge-tts (pip), ffmpeg/ffprobe.
"""
import asyncio, json, glob, os, subprocess, sys, argparse, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ap = argparse.ArgumentParser()
ap.add_argument('--slugs'); ap.add_argument('--jobs', type=int, default=6)
ap.add_argument('--voice', default='en-US-AvaNeural'); ap.add_argument('--rate', default='-6%')
ap.add_argument('--limit', type=int, default=0)
a = ap.parse_args()
import edge_tts

def page_text(story, en, mode, i):
    ids = story['versions'][mode]['pages'][i]['passages']
    parts = [en[f'passages.{x}.text'].strip() for x in ids]
    t = ' '.join(parts)
    return ' '.join(t.split())

async def synth(text, out, sem):
    async with sem:
        for attempt in range(5):
            try:
                tmp = out + '.part'
                await edge_tts.Communicate(text, a.voice, rate=a.rate).save(tmp)
                r = subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tmp, '-ac', '1', '-ar', '24000', '-b:a', '32k', '-f', 'mp3', out + '.enc'], capture_output=True)
                os.remove(tmp)
                if r.returncode: raise RuntimeError(r.stderr.decode()[:200])
                os.replace(out + '.enc', out)
                return True
            except Exception as e:
                print('retry', out, attempt, repr(e)[:120], flush=True)
                await asyncio.sleep(2 + attempt * 3)
        return False

def dur(p):
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p], capture_output=True, text=True).stdout.strip() or 0)

async def main():
    sem = asyncio.Semaphore(a.jobs)
    slugs = a.slugs.split(',') if a.slugs else sorted(os.path.basename(os.path.dirname(f)) for f in glob.glob(f'{ROOT}/stories/*/narration-assets.json'))
    if a.limit: slugs = slugs[:a.limit]
    fails = 0
    for slug in slugs:
        d = f'{ROOT}/stories/{slug}'
        story = json.load(open(f'{d}/story.json')); en = json.load(open(f'{d}/story.en.json'))
        man = json.load(open(f'{d}/narration-assets.json'))
        tasks = []; pages = []
        for p in man['pages']:
            mode, i = p['mode'], int(p['id'].rsplit('-', 1)[1]) - 1
            out = f'{d}/{p["id"]}.en.mp3'
            if os.path.exists(out): continue  # never overwrite
            tasks.append(synth(page_text(story, en, mode, i), out, sem))
        res = await asyncio.gather(*tasks)
        fails += res.count(False)
        if all(os.path.exists(f'{d}/{p["id"]}.en.mp3') for p in man['pages']):
            pages = [{'id': p['id'], 'mode': p['mode'], 'file': f'{p["id"]}.en.mp3', 'seconds': round(dur(f'{d}/{p["id"]}.en.mp3'), 3)} for p in man['pages']]
            if not os.path.exists(f'{d}/narration-assets.en.json'):
                json.dump({'engine': 'edge-tts', 'voice': a.voice, 'language': 'en-US', 'pages': pages}, open(f'{d}/narration-assets.en.json', 'w'), indent=1)
        print('story', slug, 'ok' if not fails else f'fails={fails}', flush=True)
    sys.exit(1 if fails else 0)
asyncio.run(main())
