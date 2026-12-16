importScripts("subtitles.js");

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (msg.type !== "GET_SUBS") return false;

  chrome.storage.sync.get(["manifestUrl"], async function (items) {
    try {
      const source = SubtitleSource.connect(items.manifestUrl);
      const versions = await source.subtitles(msg.videoId);
      const vtt = versions.auto || Object.values(versions)[0];
      sendResponse({ ok: true, vtt, versions });
    } catch (error) {
      sendResponse({ ok: false, reason: error.message });
    }
  });
  return true;
});
