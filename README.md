# 家庭時光365

給台灣 0–12 歲兒童家庭的分齡故事網站。純靜態 HTML、CSS、JavaScript，沒有建置步驟；GitHub Pages 使用 main 分支根目錄部署。

首頁讀取故事目錄（支援依品格單元與每三個一組 10 大水彩色系動態換色、關鍵字搜尋與各篇閱讀進度標記），搭配原書水彩背景、書法楷體單元印記與藝術英文單詞。每篇使用 `story.html?s=<slug>` 閱讀，採用新版四分齡體驗（單頁翻翻繪本、分段互動劇場、一頁六格彩色漫畫、翻書橋樑讀本，注音置於中文字下方）。目前已收錄台中市召會《家庭時光365》**00性格總覽（5 篇）＋ 01真～30重全部 30 個品格單元，共 365 篇完整故事**，每篇皆提供四分齡版本、六幅單元色系插畫、台灣中文 AI 朗讀 MP3、字幕與製作包。發音、注音及改寫仍待人工校對。

## 檔案結構

```text
index.html                   故事目錄
story.html                   共用故事頁
assets/                      共用樣式、目錄、載入器與閱讀器
stories/index.json           故事清單
stories/ice-cream-money/     第一篇 JSON、21 個 MP3、MP4、VTT、封面與 ZIP
stories/george-and-father/   第二篇 JSON（含六幅原創插畫）、21 個 MP3、MP4、VTT、封面與製作包
stories/unsprouted-mung-beans/ 第三篇 JSON（含六幅原創插畫）、21 個 MP3、VTT、封面與製作包
stories/_template/           新故事資料範本
reader.test.mjs              閱讀器與資料完整性測試
tests/                       搬移前內容雜湊與 HTTP 驗證工具
docs/ADD_STORY.md             新增故事指南
```

新增故事只需一個資料夾與一筆目錄資料，詳見 [新增故事指南](docs/ADD_STORY.md)。各故事的文字、注音、分頁、SVG 插畫與媒體路徑放在 `story.json`，不用修改共用程式。

舊 `index.html#story/...`、`#home`、`#library` 會導向第一篇並保留原路由。無錨點首頁顯示目錄並提供第一篇入口；第一篇的裝置閱讀進度沿用，其他故事各自保存。

## 驗證

```bash
npm run verify
```

`npm run verify` 會依序執行單元測試（`npm test`）與自動啟動本機靜態伺服器的 HTTP 驗證（`npm run test:http`），確認目錄、共用檔案、各故事資料與媒體全部回傳 200。GitHub Actions（`.github/workflows/ci.yml`）也會於每次 push 到 `main` 與 PR 時在 Ubuntu 與 Windows 環境自動執行此驗證。

如需在瀏覽器手動預覽畫面、聽音與字幕（不可直接用 `file://` 開啟），可啟動本機伺服器：

```bash
python3 -m http.server 8765
```

或另開終端針對指定網址執行 `node tests/http-smoke.mjs http://127.0.0.1:8765/`。

第一篇由既有網站搬移，原故事與四版本資料以搬移前 SHA-256 保護，所有媒體與資產也比對原始雜湊，確保內容未變更。請勿加入金鑰、私人字型、私人音檔或未授權歌詞。
