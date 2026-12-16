// YT 中文字幕 - popup
// 點工具列圖示時，列出目前有哪些影片有繁體中文字幕，
// 每支影片顯示縮圖、標題、頻道、上傳日期、字幕句數。
(function () {
  "use strict";

  var listEl = document.getElementById("list");
  var statusEl = document.getElementById("status");
  var sourceEl = document.getElementById("source");
  var currentEl = document.getElementById("current");

  function getVideoIdFromUrl(url) {
    try {
      return new URL(url).searchParams.get("v");
    } catch (e) {
      return null;
    }
  }

  function subtitleSummary(video) {
    const labels = { auto: "自動", whisper: "Whisper" };
    return Object.keys(video.versions)
      .map((key) => {
        const count = video.cueCounts?.[key];
        const label = labels[key] || key;
        return Number.isInteger(count) ? label + " " + count + " 句" : label;
      })
      .join(" · ");
  }

  const refresh = document.getElementById("refresh");
  async function load() {
    refresh.disabled = true;
    currentEl.style.display = "none";
    listEl.replaceChildren();
    sourceEl.textContent = "正在讀取字幕清單…";
    statusEl.textContent = "";
    try {
      const source = await SubtitleSource.configured();
      if (!source) {
        sourceEl.textContent = "尚未設定字幕 API";
        statusEl.textContent = "請先按「設定」填入伺服器網址。";
        return;
      }
      const videos = await source.list();
      const ids = Object.keys(videos);
      sourceEl.textContent = "共 " + ids.length + " 支影片";
      if (!ids.length) statusEl.textContent = "目前沒有繁體中文字幕。";
      const tabs = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      var currentId =
        tabs && tabs[0] ? getVideoIdFromUrl(tabs[0].url || "") : null;
      if (currentId) {
        currentEl.style.display = "block";
        if (videos[currentId]) {
          currentEl.className = "has";
          currentEl.textContent = "這支影片有繁體中文字幕，播放時會自動顯示。";
        } else {
          currentEl.className = "no";
          currentEl.textContent = "這支影片目前沒有繁體中文字幕。";
        }
      }

      ids.forEach(function (id) {
        var v = videos[id];
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = "https://www.youtube.com/watch?v=" + id;
        if (id === currentId) a.className = "current-video";
        a.addEventListener("click", function (e) {
          e.preventDefault();
          chrome.tabs.create({ url: a.href });
        });

        // 縮圖：YouTube 官方縮圖網址，不用另外抓
        var img = document.createElement("img");
        img.className = "thumb";
        img.src = "https://i.ytimg.com/vi/" + id + "/hqdefault.jpg";
        img.alt = "";
        img.loading = "lazy";
        img.addEventListener("error", function () {
          img.style.display = "none";
        });
        a.appendChild(img);

        var textDiv = document.createElement("div");
        textDiv.className = "text";
        var titleDiv = document.createElement("div");
        titleDiv.className = "title";
        titleDiv.textContent = v.title || id;
        const meta = document.createElement("div");
        meta.className = "meta";
        meta.textContent = [v.channel, v.publishedAt, subtitleSummary(v), id]
          .filter(Boolean)
          .join(" · ");
        textDiv.append(titleDiv, meta);
        a.appendChild(textDiv);
        li.appendChild(a);
        listEl.appendChild(li);
      });
    } catch {
      sourceEl.textContent = "無法取得影片清單";
      statusEl.textContent = "請檢查網路連線，再按重新整理。";
    } finally {
      refresh.disabled = false;
    }
  }
  document.getElementById("settings").onclick = () =>
    chrome.runtime.openOptionsPage();
  refresh.addEventListener("click", load);
  load();
})();
