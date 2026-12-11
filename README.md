# YT 中文字幕（Chrome 擴充功能）

打開指定的 YouTube 影片時，自動載入事先翻譯好的繁體中文字幕。

## 點圖示看清單（v1.2.0）

點 Chrome 工具列的擴充功能圖示，會彈出清單，顯示目前有哪些影片有繁體中文字幕：每支影片的縮圖、標題、頻道、上傳日期、字幕句數，以及來源是 server 還是內附。點清單裡的影片會在新分頁打開 YouTube。如果正在看的 YouTube 影片有字幕，清單上方會顯示「這支影片有繁體中文字幕」；沒有的話會顯示目前沒有。清單是每次點開時即時去字幕 server 的 manifest 抓的，所以字幕管理空間推上 GitHub、Cloudflare 重新部署後，隔一分鐘左右再點開就會看到新影片，不用重裝擴充功能。

上傳日期優先用 manifest 裡的 `publishedAt`（例如 `"2026-12-04"`，顯示為 2026/12/04）；manifest 沒寫時，popup 會去抓影片頁面解析 `uploadDate`，抓不到就顯示「上傳日期未知」，不會亂猜。縮圖直接用 `https://i.ytimg.com/vi/<影片ID>/hqdefault.jpg`，不用另外抓。

Manifest 新格式（舊的字串格式也還支援）：`{ "影片ID": { "vtt": "字幕VTT網址", "publishedAt": "2026-12-04" }, ... }`

## 目前有字幕的影片

- `GwiK-LkJGv4` — The Future of Shopping, Amazon's Edge, and Cryptography Concerns ｜ Sharp Tech with Ben Thompson
  - 字幕：`subs/GwiK-LkJGv4.zh-Hant.vtt`（繁體中文，2907 句）

## 安裝（電腦 Chrome）

1. 把 `yt-subs-extension.zip` 解壓縮，得到 `yt-subs-extension` 資料夾。
2. Chrome 開 `chrome://extensions`，右上角打開「開發人員模式」。
3. 點「載入未封裝項目」，選 `yt-subs-extension` 資料夾。
4. 開 https://www.youtube.com/watch?v=GwiK-LkJGv4 ，影片下方就會自動出現中文字幕，右上角有「中文字幕：開／關」可以切換。

不用上架 Chrome Web Store，個人使用這樣載入就可以了。缺點是每次 Chrome 啟動可能會提醒這是開發人員模式的擴充功能，點掉就好；要長期用、發給別人，再考慮上架。

## 字幕怎麼來（server 版）

現在這版是「內附字幕」：字幕檔直接放在擴充功能裡，不用 server 就能用。

要改成 server 版，流程是：

1. 把 `subs/` 裡的 `.vtt` 和 `subs-manifest.json` 放到一個能公開存取的 server（例如 GitHub Pages、自己的網站、Google Drive 公開連結）。
   Manifest 格式：`{ "影片ID": "字幕VTT網址", ... }`
2. 在擴充功能的設定頁（點工具列的擴充功能圖示，或 `chrome://extensions` → 這個擴充功能 → 詳細資料 → 擴充功能選項）填入 manifest 網址，儲存。
3. 重新整理 YouTube 頁面。

之後有新影片、字幕有修正，只要更新 server 上的檔案，電腦上的擴充功能不用重裝就會自動抓到新版。Server 上的 VTT 記得要允許跨來源存取（CORS），GitHub Pages、一般靜態網站預設都可以；Google Drive 的公開下載連結也可以用，但格式要確認是直接下載連結。

## 新增一支影片

1. 翻好字幕，存成 WebVTT（`.vtt`），檔名用 `影片ID.zh-Hant.vtt`。
2. 放進 `subs/`（內附版），或上傳到 server 並加進 manifest（server 版）。
3. 內附版要重新載入擴充功能（`chrome://extensions` → 重新整理圖示）；server 版不用。
