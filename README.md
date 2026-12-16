# YT 中文字幕 2.0.0

在 Chrome 開啟 `chrome://extensions`，打開「開發人員模式」，選「載入未封裝項目」，指定解壓後含 manifest.json 的資料夾。升級時可覆蓋原資料夾、移除舊 options.html、options.js 和 subs-manifest.json，按擴充功能的重新載入，再重新整理已開啟的 YouTube 分頁。

點工具列圖示可查看影片、版本和句數。播放影片時會自動顯示繁體中文字幕。多版本影片可直接切換，優先沿用已記住且仍可用的版本，否則採用 API 預設版本。更新字幕後重新整理影片即可重新下載。

## 資料來源

固定使用 https://yt-sub-server.opmm0809.workers.dev 的公開 GET API，預設 zh-Hant。

- /api/videos 提供清單、標題、頻道、日期與各版本句數。缺少標題時顯示影片 ID。
- /api/videos/:id 提供可用版本與預設版本。
- /api/subtitles/:id?version=… 提供 WebVTT。某版本暫時無法下載時仍可播放其他版本。

2.0 移除自訂來源及舊版字幕清單，舊設定會被忽略。縮圖沿用 YouTube 圖片服務。擴充功能只讀取字幕，不含管理密鑰或上傳功能。

執行 `node --test` 可測試 API 路徑與錯誤處理，無須連線。
