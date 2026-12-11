// YT 中文字幕 - background service worker
// 負責去字幕 server 抓 VTT。放在 background 抓，就不會被網頁的 CORS 擋住
//（前提是 manifest.json 的 host_permissions 包含那個 server 的網域）。
// 沒有設定 server 時直接回傳失敗，content script 會改用內附字幕。

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg.type !== "GET_SUBS") return false;

  chrome.storage.sync.get(["manifestUrl"], function (items) {
    var manifestUrl = (items.manifestUrl || "").trim();
    if (!manifestUrl) {
      sendResponse({ ok: false, reason: "no-manifest-url" });
      return;
    }
    fetch(manifestUrl)
      .then(function (r) { if (!r.ok) throw new Error("manifest HTTP " + r.status); return r.json(); })
      .then(function (manifest) {
        var entry = manifest && manifest[msg.videoId];
        // manifest 一筆可能是字串（VTT 網址）或物件 { vtt, publishedAt }
        var url = typeof entry === "string" ? entry
          : (entry && (entry.vtt || entry.url || entry.file));
        if (!url) throw new Error("video not in manifest");
        // manifest 裡可以用相對路徑（例如 "subs/xxx.vtt"），
        // 這時以 manifest 的網址為基準解析成完整網址
        //（Cloudflare Pages 上傳時就是這樣寫）。
        url = new URL(url, manifestUrl).href;
        return fetch(url);
      })
      .then(function (r) { if (!r.ok) throw new Error("vtt HTTP " + r.status); return r.text(); })
      .then(function (vtt) { sendResponse({ ok: true, vtt: vtt }); })
      .catch(function (e) { sendResponse({ ok: false, reason: String(e && e.message || e) }); });
  });
  return true; // 非同步回覆
});
