# R2 媒體搬遷

狀態（2026-11-25）：已完成盤點與搬遷程式，尚未上傳或切換正式網站。執行環境沒有 Cloudflare 登入或 R2 憑證。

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

## 公開讀取與 CORS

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

## 切換閘門（尚未完成）

1. 上傳成功，再以公開網址逐檔驗證 SHA-256 與 CORS。
2. 檢查音檔／影片 Range 請求、MIME、字幕與行動裝置播放。
3. 網站加入統一媒體來源設定，涵蓋首頁封面、故事場景、音訊、影片、字幕、分享與離線下載；JSON 仍本地讀取。
4. 小量故事驗證後才切全部，更新 Service Worker 快取版本。保留原路徑與原媒體可即時回復。
5. 不以刪除 Git 原檔當成本輪搬遷步驟，歷史檔案清理另行評估。

## 官方文件

- https://developers.cloudflare.com/r2/examples/aws/boto3/
- https://developers.cloudflare.com/r2/buckets/cors/
- https://developers.cloudflare.com/r2/buckets/public-buckets/
