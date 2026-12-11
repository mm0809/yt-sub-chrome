// YT 中文字幕 - content script
// 在 youtube.com/watch 上執行：讀出影片 ID，問 background 去字幕 server
// 抓對應的 VTT，再用一個 overlay div 跟著 video.currentTime 顯示字幕。
// v1.3.0 起不再內附字幕，字幕全部來自 server。
(function () {
  "use strict";

  var currentVideoId = null;
  var cues = [];
  var video = null;
  var overlay = null;
  var toggleBtn = null;
  var enabled = true;
  var rafId = 0;
  // v1.4.0：多版本字幕。versionCues 是 { 版本名: cues }，
  // currentVersion 是目前顯示的版本（預設 auto 自動字幕版）。
  var versionCues = {};
  var versionKeys = [];
  var currentVersion = "auto";
  var versionBar = null;
  var versionBtns = {};

  function getVideoId() {
    try {
      return new URLSearchParams(location.search).get("v");
    } catch (e) {
      return null;
    }
  }

  function parseTime(s) {
    var m = s.trim().match(/(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)/);
    if (!m) return 0;
    var h = m[1] ? parseInt(m[1], 10) : 0;
    return h * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
  }

  function parseVTT(text) {
    var out = [];
    var blocks = text.replace(/^\uFEFF/, "").split(/\r?\n\r?\n/);
    for (var i = 0; i < blocks.length; i++) {
      var lines = blocks[i].split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
      if (!lines.length) continue;
      // WEBVTT header / NOTE / STYLE blocks: skip
      if (/^WEBVTT/.test(lines[0]) || /^NOTE/.test(lines[0]) || /^STYLE/.test(lines[0])) continue;
      var timeIdx = -1;
      for (var j = 0; j < lines.length; j++) {
        if (lines[j].indexOf("-->") !== -1) { timeIdx = j; break; }
      }
      if (timeIdx === -1) continue;
      var parts = lines[timeIdx].split("-->");
      var cueText = lines.slice(timeIdx + 1).join("\n").trim();
      if (!cueText) continue;
      out.push({
        start: parseTime(parts[0]),
        end: parseTime(parts[1]),
        text: cueText
      });
    }
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
  }

  function createOverlay() {
    if (overlay) return;
    overlay = document.createElement("div");
    overlay.id = "yt-zh-subs-overlay";
    overlay.style.cssText = [
      "position:absolute", "left:50%", "bottom:8%", "transform:translateX(-50%)",
      "max-width:80%", "z-index:9999", "pointer-events:none",
      "background:rgba(0,0,0,0.75)", "color:#fff",
      "font-size:22px", "line-height:1.5", "text-align:center",
      "padding:4px 12px", "border-radius:6px",
      "font-family:Roboto,Arial,sans-serif", "white-space:pre-line",
      "display:none"
    ].join(";");
    toggleBtn = document.createElement("button");
    toggleBtn.textContent = "中文字幕：開";
    toggleBtn.style.cssText = [
      "position:absolute", "top:12px", "right:12px", "z-index:10000",
      "background:rgba(0,0,0,0.6)", "color:#fff", "border:1px solid rgba(255,255,255,0.4)",
      "border-radius:16px", "padding:4px 12px", "font-size:13px", "cursor:pointer"
    ].join(";");
    toggleBtn.addEventListener("click", function () {
      enabled = !enabled;
      toggleBtn.textContent = enabled ? "中文字幕：開" : "中文字幕：關";
      if (!enabled && overlay) overlay.style.display = "none";
    });
    // 版本切換列：只有一支影片有多個字幕版本時才顯示。
    // 兩個按鈕（自動 / Whisper），點一下立刻換版，不用重新整理。
    versionBar = document.createElement("div");
    versionBar.id = "yt-zh-subs-versions";
    versionBar.style.cssText = [
      "position:absolute", "top:48px", "right:12px", "z-index:10000",
      "display:none", "gap:4px"
    ].join(";");
    versionBar.style.display = "none";
    var labels = { auto: "自動", whisper: "Whisper" };
    ["auto", "whisper"].forEach(function (key) {
      var b = document.createElement("button");
      b.textContent = labels[key] || key;
      b.dataset.version = key;
      b.style.cssText = [
        "background:rgba(0,0,0,0.6)", "color:#fff", "border:1px solid rgba(255,255,255,0.4)",
        "border-radius:16px", "padding:4px 12px", "font-size:13px", "cursor:pointer"
      ].join(";");
      b.addEventListener("click", function () { switchVersion(key); });
      versionBtns[key] = b;
      versionBar.appendChild(b);
    });
    var player = document.getElementById("movie_player") || document.body;
    player.style.position = player.style.position || "relative";
    player.appendChild(overlay);
    player.appendChild(toggleBtn);
    player.appendChild(versionBar);
  }

  // 標示目前選中的版本按鈕（白底黑字），其他維持半透明。
  function updateVersionBar() {
    if (!versionBar) return;
    versionBar.style.display = versionKeys.length > 1 ? "flex" : "none";
    versionKeys.forEach(function (key) {
      var b = versionBtns[key];
      if (!b) return;
      var active = key === currentVersion;
      b.style.background = active ? "rgba(255,255,255,0.9)" : "rgba(0,0,0,0.6)";
      b.style.color = active ? "#000" : "#fff";
    });
  }

  // 換版本：立刻改用該版的 cues 繼續播，不用重新整理頁面。
  // 選擇會記在 chrome.storage.sync，下次開影片預設就用上次選的版本
  //（如果那支影片有那個版本的話）。
  function switchVersion(key) {
    if (!versionCues[key] || key === currentVersion) return;
    currentVersion = key;
    cues = versionCues[key];
    updateVersionBar();
    try { chrome.storage.sync.set({ versionChoice: key }); } catch (e) { /* 忽略 */ }
  }

  function tick() {
    rafId = requestAnimationFrame(tick);
    if (!video || !overlay || !enabled || !cues.length) return;
    var t = video.currentTime;
    var found = null;
    // cues are sorted; a linear scan from the end is fine for 2907 cues,
    // but binary search is cheap and safe.
    var lo = 0, hi = cues.length - 1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (t < cues[mid].start) hi = mid - 1;
      else if (t > cues[mid].end) lo = mid + 1;
      else { found = cues[mid]; break; }
    }
    // Auto captions overlap: if several cues cover this time, show the
    // latest-starting one.
    if (found) {
      for (var i = cues.indexOf(found) + 1; i < cues.length && cues[i].start <= t; i++) {
        if (t <= cues[i].end) found = cues[i];
      }
    }
    if (found) {
      if (overlay.textContent !== found.text) overlay.textContent = found.text;
      overlay.style.display = "block";
    } else {
      overlay.style.display = "none";
    }
  }

  function loadForVideo(videoId) {
    if (!videoId) return;
    currentVideoId = videoId;
    cues = [];
    versionCues = {};
    versionKeys = [];
    currentVersion = "auto";
    if (overlay) overlay.style.display = "none";
    if (versionBar) versionBar.style.display = "none";
    // 問 background：去字幕 server 的 manifest 找這支影片、抓 VTT。
    // v1.3.0 起不再內附字幕，server 上沒有就是沒有，不再 fallback。
    // v1.4.0 起 background 回 versions（每個版本的 VTT 都給）。
    chrome.runtime.sendMessage({ type: "GET_SUBS", videoId: videoId }, function (resp) {
      if (videoId !== currentVideoId) return; // 使用者已換片
      var versions = (resp && resp.ok && resp.versions) ? resp.versions : null;
      if (!versions && resp && resp.ok && resp.vtt) versions = { auto: resp.vtt };
      if (!versions) {
        // 這支影片沒有翻譯好的字幕：什麼都不做，不打擾使用者
        cues = [];
        return;
      }
      Object.keys(versions).forEach(function (key) {
        versionCues[key] = parseVTT(versions[key]);
      });
      versionKeys = Object.keys(versionCues).filter(function (key) {
        return versionCues[key].length > 0;
      });
      if (!versionKeys.length) { cues = []; return; }
      // 預設用自動字幕版；使用者上次選過別的版本且這支影片有，就沿用。
      var preferred = versionKeys.indexOf("auto") !== -1 ? "auto" : versionKeys[0];
      try {
        chrome.storage.sync.get(["versionChoice"], function (items) {
          if (videoId !== currentVideoId) return;
          var saved = items && items.versionChoice;
          if (saved && versionKeys.indexOf(saved) !== -1) preferred = saved;
          currentVersion = preferred;
          cues = versionCues[currentVersion];
          createOverlay();
          updateVersionBar();
        });
      } catch (e) {
        currentVersion = preferred;
        cues = versionCues[currentVersion];
        createOverlay();
        updateVersionBar();
      }
    });
  }

  function watchVideo() {
    video = document.querySelector("video");
    if (!video) return;
    cancelAnimationFrame(rafId);
    tick();
  }

  function check() {
    var vid = getVideoId();
    if (vid && vid !== currentVideoId) loadForVideo(vid);
    if (vid) watchVideo();
  }

  // YouTube 是 SPA，換片不會重新載入頁面：定時檢查 videoId / video
  setInterval(check, 1000);
  document.addEventListener("yt-navigate-finish", check);
  check();
})();
