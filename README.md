# YT 中文字幕（Chrome 擴充功能）

打開指定的 YouTube 影片時，自動載入事先翻譯好的繁體中文字幕。

## 點圖示看清單（v1.3.0）

點 Chrome 工具列的擴充功能圖示，會彈出清單，顯示目前有哪些影片有繁體中文字幕：每支影片的縮圖、標題、頻道、上傳日期、字幕句數。點清單裡的影片會在新分頁打開 YouTube。如果正在看的 YouTube 影片有字幕，清單上方會顯示「這支影片有繁體中文字幕」；沒有的話會顯示目前沒有。清單是每次點開時即時去字幕 server 的 manifest 抓的，所以字幕管理空間推上 GitHub、Cloudflare 重新部署後，隔一分鐘左右再點開就會看到新影片，不用重裝擴充功能。

v1.3.0 起不再內附字幕：擴充功能裡沒有任何 `.vtt`，字幕全部來自 server。沒網路、或 server 的 manifest 讀不到時，字幕就不會顯示，popup 也會顯示讀不到清單。

v1.3.1 修了一個快取問題：server 的 `_headers` 本來對所有檔案都給 `Cache-Control: max-age=3600`，manifest 更新後一小時內，擴充功能按「重新整理」還是拿到舊清單（直接在瀏覽器開 manifest 網址看到的是新版，兩邊快取不同）。現在 popup 和 background 抓 manifest、VTT 都用 `cache: "no-store"`，server 端也把 `subs-manifest.json` 改成 `max-age=60`，以後推新影片一分鐘內就會出現在清單裡。

v1.3.2 修了一個播放時字幕完全不出現的 bug：popup 沒填設定時會用預設 manifest 網址，但 background 之前是沒填設定就直接回失敗，content script 拿不到 VTT，連開／關按鈕都不會出現。現在 background 沒填設定時也用同一個預設網址 `https://yt-sub-server.pages.dev/subs-manifest.json`，不用在設定頁填也會有字幕。

上傳日期優先用 manifest 裡的 `publishedAt`（例如 `"2026-12-04"`，顯示為 2026/12/04）；manifest 沒寫時，popup 會去抓影片頁面解析 `uploadDate`，抓不到就顯示「上傳日期未知」，不會亂猜。縮圖直接用 `https://i.ytimg.com/vi/<影片ID>/hqdefault.jpg`，不用另外抓。

Manifest 新格式（舊的字串格式也還支援）：`{ "影片ID": { "vtt": "字幕VTT網址", "publishedAt": "2026-12-04" }, ... }`

## 目前有字幕的影片（都在 server 上，擴充功能不內附）

- `GwiK-LkJGv4` — The Future of Shopping, Amazon's Edge, and Cryptography Concerns ｜ Sharp Tech with Ben Thompson（繁體中文，2907 句，上傳 2026/12/04）
- `BG-Qv5yVgLs` — Apple's AI Conundrum: How Will Agents Change Phones?（繁體中文，3208 句）

## 安裝（電腦 Chrome）

1. 把 `yt-subs-extension.zip` 解壓縮，得到 `yt-subs-extension` 資料夾。
2. Chrome 開 `chrome://extensions`，右上角打開「開發人員模式」。
3. 點「載入未封裝項目」，選 `yt-subs-extension` 資料夾。
4. 開 https://www.youtube.com/watch?v=GwiK-LkJGv4 ，影片下方就會自動出現中文字幕，右上角有「中文字幕：開／關」可以切換。

不用上架 Chrome Web Store，個人使用這樣載入就可以了。缺點是每次 Chrome 啟動可能會提醒這是開發人員模式的擴充功能，點掉就好；要長期用、發給別人，再考慮上架。

## 字幕怎麼來（server 版，預設）

字幕全部放在 server 上：`https://yt-sub-server.pages.dev/subs-manifest.json`，由字幕管理空間推到 GitHub、Cloudflare Pages 自動部署。

設定方式：

1. 在擴充功能的設定頁（點工具列的擴充功能圖示，或 `chrome://extensions` → 這個擴充功能 → 詳細資料 → 擴充功能選項）填入 manifest 網址，預設就是上面那個，儲存。
2. 重新整理 YouTube 頁面。

之後有新影片、字幕有修正，只要更新 server 上的檔案，電腦上的擴充功能不用重裝就會自動抓到新版。

## 新增一支影片

1. 翻好字幕，存成 WebVTT（`.vtt`），檔名用 `影片ID.zh-Hant.vtt`。
2. 上傳到 server 並加進 manifest。
3. 不用重新載入擴充功能，server 版會自動抓到新版。
