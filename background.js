importScripts("subtitles.js");

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== "GET_SUBS") return false;
  SubtitleSource.configured()
    .then((source) => {
      if (!source) throw new Error("尚未設定字幕 API");
      return source.load(msg.videoId);
    })
    .then(
      (data) => sendResponse({ ok: true, ...data }),
      (error) => sendResponse({ ok: false, reason: error.message }),
    );
  return true;
});
