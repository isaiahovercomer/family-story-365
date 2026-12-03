# English (i18n) work: hand-off log

Branch: `feat/i18n-en` (worktree /workspace/fs365-i18n). Work dir (not in git): /workspace/fs365-i18n-work.
Chinese must stay byte-for-byte unchanged in behaviour; English is added only behind `isEn()`.

## Stage 1: investigation (done, 2026-12-03 00:10 Taipei)
- Static site (no build). Pages: index.html, story.html, book.html; modules in assets/. Media via Pages Function -> R2 `familytime365-media`, falls back to repo static files.
- 365 stories; each has story.json (passages a..z, versions, discussion, learning, scenes alt) and 21 prerecorded zh MP3 (7,665 files, 25.3 h, edge-tts zh-TW) listed in narration-assets.json. Audio text == joined passages of each page (verified 7,665/7,665).
- Untranslated Chinese in story.json that the UI does not show is skipped (original, production notes).
- Volume: ~267k Chinese chars story-specific + 334 shared strings + ~300 JS/HTML UI lines + catalog index titles.
- Voice plan: `<id>.en.mp3` next to the zh file (new files only). No Gemini API key / Gemini CLI login on the box, so TTS = edge-tts `en-US-AvaNeural`; browser speechSynthesis (en-US) is the fallback when an mp3 is missing.
- Model quota (agy): Claude models 0% until 2026-12-03 11:59 Taipei; Gemini 5-hour window exhausted, resets 2026-12-03 ~04:11 Taipei; weekly 38%. gemini CLI installed via npx but unauthenticated; no GEMINI_API_KEY.

## Stage 2: UI i18n (done, 2026-12-03 07:50 Taipei)
assets/i18n.js (toggle 中/EN top right, remembers choice in localStorage `family-story-365-lang`, `?lang=en|zh`), assets/i18n-en.json (423 exact + 101 patterns), story/catalog/audio integration in book-experience.js, catalog.js, faith-reading.js, pwa-features.js, viewing-display.js; sw cache v21. Zh render verified identical to main (only the toggle added). npm run verify passes (80 tests + 7612 HTTP checks). Headless Chrome 390/1280, zh+en: 0 pageerror; only leftover Chinese in EN = the intentional bilingual toggle label and decorative unit seal.
English voice now: browser speechSynthesis (en-US) reading the English page text; used when `_meta.audioEn` is absent/false or the `.en.mp3` fails to load.

## Stage 3: content translation (done, 2026-12-03 evening)
365/365 stories have stories/<slug>/story.en.json; stories/index.en.json 365/365; shared strings 334/334. Built by scripts/i18n/build-en.py from /workspace/fs365-i18n-work/final (asserts every key is translated and has no Chinese). Checks: no emoji/cross symbols, no artifacts, Scripture refs in Recovery Version abbreviations (2 refs are odd only because the source data is odd: pressured-06 verse/ref fields are "壓"/"入基督裡"). right-04 "custodian" changed to "cleaning lady" (女工友).
Fixed in the same pass: (1) English hero eyebrow no longer repeats the unit ("Genuine 11 · Honest"); (2) comic/theatre captions no longer show "Panel 1 · Panel 1" (generic "Scene N/Panel N" titles are shown once, English mode only; Chinese text unchanged).

## Stage 4: English voice recordings (not started)
Isaiah's decision: wait for Gemini TTS; recordings go to R2 familytime365-media (he will add write access). scripts/i18n/make-audio.py (edge-tts) exists but is NOT to be used for publishing unless he changes his mind. When recordings exist, add `"_meta": {"audioEn": true}` to story.en.json and narration-assets.en.json.

## Stage 5: deploy
See PR for feat/i18n-en. Pages auto-deploys main.

## Narration speed 0.5x (added 2026-12-03 evening)
- `SPEED_RATES = [0.5, 0.8, 1, 1.15]` in assets/viewing-display.js; labels zh "0.5 倍", en "0.5×" (other chips unchanged).
- Stored in `localStorage['family-story-365-prefs-v1'].rate`, shared by zh and en.
- Chips: prefs bar plus a "Speed / 語速" group inside each audio host's viewing toolbar (flipbook, theatre, comic, faith), so it is usable in fullscreen and cast.
- zh MP3: `applyAudioRate()` sets `playbackRate`, `defaultPlaybackRate`, `preservesPitch=true`. English TTS: `utterance.rate`; FaithVoice reads the rate per line.
- Test: /workspace/fs365-i18n-work/speed_test.py style Playwright check (stub SpeechSynthesisUtterance, record media play); unit test in tests/viewing-display.test.mjs.
