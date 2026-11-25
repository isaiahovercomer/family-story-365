# R2 媒體搬遷

狀態（2026-11-25）：R2 上傳與網站接入已完成。4,846 檔、310.56 MB 於台灣時間 18:29 完成上傳與逐檔 SHA-256 校驗；網站於本輪部署後已確認透過原網址讀取 R2。

- 上傳紀錄：https://github.com/isaiahovercomer/family-story-365/actions/runs/45590859440
- 接入版本：a0c3a84186809e057eac99f6cca8bebea2c40470，Cloudflare Pages 部署成功。
- 47 項單元測試通過；Ubuntu 與 Windows CI 通過。
- 正式站抽驗 MP3、MP4、SVG、VTT：回應標示 X-Media-Source: r2；下載 SHA-256 與本地原檔一致；Range bytes=0-31 回傳 206，內容正確。首頁回傳 200。
- Android/iOS 實機播放與完整離線操作尚未重新實測。

## 現行架構

`wrangler.toml` 將 `STORY_MEDIA` 綁定到 `familytime365-media`。
`functions/stories/[[path]].js` 在既有 /stories/ 路徑提供媒體；前端與 JSON 不改網址。
`_routes.json` 只讓媒體副檔名呼叫 Function，首頁、程式碼與 JSON 維持靜態服務。
因此不需要公開 R2 儲存桶、另購網域或設定跨來源 CORS。
R2 缺檔、未綁定或讀取異常時回到現有靜態原檔；原始素材與 Git 歷史均保留。
目前是「流量讀取來源切換」，尚未移除 Pages 部署中的備援媒體，因此部署包容量尚未縮小。
Function 每次未命中瀏覽器快取的媒體請求會查詢 R2 metadata，GET 再讀取內容；瀏覽器快取一小時，尚未額外實作 edge Cache API。應監看 Workers / R2 請求量。
GitHub Pages 舊網址仍使用原靜態媒體。

搬遷工作流程只在流程檔變動或手動觸發時執行，不隨一般網站更新重複上傳。密鑰僅注入上傳步驟；報告保存 14 天。

## 本次範圍

`stories/` 下的圖片、音檔、影片與字幕：4,846 檔，約 310.56 MB。
JSON、製作套件 ZIP、文字說明留在前端；既有來源檔案全部保留。包含霜淇淋故事的媒體會逐位元複製，不改寫原檔。

## 執行

使用完整 repo checkout、Python 3 與最新 boto3（`python -m pip install boto3`）。
憑證只透過環境變數提供，不能放入 Git、網頁或公開報告：

- R2_ACCOUNT_ID
- R2_ACCESS_KEY_ID
- R2_SECRET_ACCESS_KEY
- R2_BUCKET（已建立的儲存桶，建議 familytime365-media）
- R2_PUBLIC_BASE_URL（驗證時使用，必須為 HTTPS 公開媒體根網址）

憑證限目標儲存桶的物件讀寫權限。不要在聊天中貼密鑰。可在可信的本機終端設定環境變數後執行：

```sh
python scripts/test-migrate-r2.py
python scripts/migrate-r2.py inventory
python scripts/migrate-r2.py upload
python scripts/migrate-r2.py verify-public
```

預設報告在 `/tmp/family365-r2-report.json`，Windows 請以 `--report` 指定可寫入路徑。腳本不建立儲存桶、不更改公開權限、不刪除任何檔案，也不切換網站。
每次重新執行都會掃描來源：同 hash 與大小的物件略過，異動同名物件拒絕覆寫。新物件以條件寫入防止競爭覆蓋，上傳後下載比對 SHA-256。錯誤會中止，修復後可重跑；完整性報告 complete=false 表示未完成。

## 備用方案：另設媒體網域與 CORS（目前不需要）

正式公開媒體應綁定自己的媒體網域；r2.dev 僅供開發測試，不能當成正式流量方案。若沒有自己的網域，可另實作 Pages Function / Worker 讀取 R2 binding，但須處理 Range、快取與請求費用，再進行切換。

儲存桶需要允許正式網站來源的 GET/HEAD（供離線保存、字幕與媒體讀取）。以下為 S3 格式 CORS 規格；套用前先讀取既有規則，不能直接覆蓋其他用途的設定：

```json
{
  "CORSRules": [{
    "AllowedOrigins": ["https://familytime365.pages.dev", "https://isaiahovercomer.github.io"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges", "ETag"],
    "MaxAgeSeconds": 3600
  }]
}
```

## 後續驗證與容量整理

1. 已完成 authenticated 上傳完整校驗及正式站四種媒體抽驗；可繼續擴大抽樣。
2. Android/iOS 實測播放、拖曳進度、字幕、離線保存。
3. 觀察 Workers / R2 請求量，視需要加入 edge Cache API 或自訂媒體網域。
4. 完成備援替代設計後，再評估從部署產物排除媒體；此輪不刪除來源或 Git 歷史。
5. 回復：取消媒體 Function 路由即可回到原靜態服務。R2 物件保留，不需重新下載。

## 官方文件

- https://developers.cloudflare.com/r2/examples/aws/boto3/
- https://developers.cloudflare.com/r2/buckets/cors/
- https://developers.cloudflare.com/r2/buckets/public-buckets/
