import asyncio, hashlib, json, pathlib, time, urllib.request
from playwright.async_api import async_playwright
from fontTools.ttLib import TTFont
base = 'http://localhost:8124'
font = pathlib.Path('site/assets/fonts/Bakudai-Regular-05385cf0.woff2')
for attempt in range(5):
    try:
        remote = urllib.request.urlopen(base + '/' + str(font.relative_to('site')) + '?check=ed9f59544cfdabd6788016d1d6e01892ded94f83-' + str(attempt), timeout=12).read()
        print('Response length:',len(remote),'local:',font.stat().st_size,flush=True)
        if remote == font.read_bytes():
            break
    except OSError as error:
        print(error,flush=True)
    time.sleep(2)
else:
    raise Exception('Public font did not match')
index = json.load(urllib.request.urlopen(base + '/stories/index.json'))
chars = set('今天，想讀哪一個品格故事？餧養禱告彀豫藉著' + ''.join(e['title'] + e['source']['unit'] for e in index))
missing = sorted(chars - {chr(k) for k in TTFont(font).getBestCmap()})
print('Matched production font bytes. Titles:',len(index),'distinct characters:',len(chars),'missing:', ''.join(missing), flush=True)
async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(channel='chrome', args=['--no-sandbox'])
        ctx = await browser.new_context(viewport={'width':390,'height':844})
        page = await ctx.new_page()
        for path in ['/', '/story.html?s=clear-04']:
            await page.goto(base+path,wait_until='domcontentloaded')
            await page.wait_for_function("document.documentElement.classList.contains('display-font-ready')",timeout=60000)
            await page.wait_for_function("caches.match('/assets/fonts/Bakudai-Regular-05385cf0.woff2').then(Boolean)")
            assert await page.evaluate("document.fonts.check('24px \"Family Display\"')")
            print('Font loaded and cached:',path,flush=True)
        await page.evaluate("navigator.serviceWorker.ready")
        await page.wait_for_function('!!navigator.serviceWorker.controller')
        await ctx.set_offline(True)
        await page.reload(wait_until='domcontentloaded')
        await page.wait_for_function("document.documentElement.classList.contains('display-font-ready')",timeout=45000)
        print('Offline reload with bundled font passed',flush=True)
        await browser.close()
asyncio.run(main())
