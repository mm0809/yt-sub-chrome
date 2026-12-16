# YT 中文字幕（Chrome 擴充功能）

打開指定的 YouTube 影片時，自動載入事先翻譯好的繁體中文字幕。

## 字幕來源與版本（v1.5.0）

預設使用 Cloudflare Worker 的 [影片清單](https://yt-sub-server.opmm0809.workers.dev/api/videos)。點工具列圖示會列出有字幕的影片和各版本句數。點影片可開啟 YouTube。播放時，擴充功能會查詢 `/api/videos/:id`，再從回傳的 `versions` 路徑取得 `/api/subtitles/:id?version=...` 的 WebVTT。影片若有多個版本，可在播放器切換自動版和 Whisper 版，擴充功能會記住選擇。

設定頁可填入自訂的 `/api/videos` 網址或舊版 manifest JSON 網址。之前手動儲存的網址會繼續使用。清空欄位、儲存並重新整理影片即可改用預設 API。舊版清單支援相對路徑字串、含 `vtt` 的物件與多版本 `versions` 物件。

上傳日期優先用 manifest 裡的 `publishedAt`（例如 `"2026-12-04"`，顯示為 2026/12/04）；manifest 沒寫時，popup 會去抓影片頁面解析 `uploadDate`，抓不到就顯示「上傳日期未知」，不會亂猜。縮圖直接用 `https://i.ytimg.com/vi/<影片ID>/hqdefault.jpg`，不用另外抓。

## 目前有字幕的影片（都在 server 上，擴充功能不內附）

- `GwiK-LkJGv4` — The Future of Shopping, Amazon's Edge, and Cryptography Concerns ｜ Sharp Tech with Ben Thompson（繁體中文，2907 句，上傳 2026/12/04）
- `BG-Qv5yVgLs` — Apple's AI Conundrum: How Will Agents Change Phones?（繁體中文，3208 句）

## 安裝（電腦 Chrome）

1. 將擴充功能 ZIP 解壓縮，或直接使用此儲存庫的資料夾。
2. Chrome 開 `chrome://extensions`，右上角打開「開發人員模式」。
3. 點「載入未封裝項目」，選擇含有 `manifest.json` 的資料夾。
4. 開 https://www.youtube.com/watch?v=GwiK-LkJGv4 ，影片下方就會自動出現中文字幕，右上角有「中文字幕：開／關」可以切換。

不用上架 Chrome Web Store，個人使用這樣載入就可以了。缺點是每次 Chrome 啟動可能會提醒這是開發人員模式的擴充功能，點掉就好；要長期用、發給別人，再考慮上架。
