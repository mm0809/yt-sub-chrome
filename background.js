importScripts("subtitles.js");

const source = SubtitleSource.connect();
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type !== "GET_SUBS") return false;
  source.load(msg.videoId).then(
    (data) => sendResponse({ ok: true, ...data }),
    (error) => sendResponse({ ok: false, reason: error.message }),
  );
  return true;
});
