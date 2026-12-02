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

## Stage 2: UI i18n (NOT started: waiting for agy quota)
Spec: /workspace/fs365-i18n-work/CODE-SPEC.md. `pipeline.py` (background, waits for quota) runs it, then translations.

## Stage 3: content translation (146 of 365 stories translated, in /workspace/fs365-i18n-work/final)
Tools: scripts/i18n/extract.py (zh units), orchestrate.py (batches, validation, retries), scripts/i18n/build-en.py (assemble stories/*/story.en.json + stories/index.en.json).
Still to translate: 219 stories, 334 shared strings, catalog index (730 strings).

## Stage 4: English voice (not started; needs stage 3)
scripts/i18n/make-audio.py (resumable, never overwrites). Adds stories/<slug>/<id>.en.mp3 and narration-assets.en.json. ~430 MB at 32 kbps mono.

## Stage 5: deploy (not started)
Pages auto-deploys main. PR -> merge -> verify live.
