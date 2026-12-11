// YT 中文字幕 - popup
// 點工具列圖示時，列出目前有哪些影片有繁體中文字幕，
// 每支影片顯示縮圖、標題、頻道、上傳日期、字幕句數。
// 來源有兩個：字幕 server 的 manifest（設定頁填的網址，
// 沒填就用預設的 Cloudflare Pages），以及擴充功能內附的字幕。
(function () {
  "use strict";

  var DEFAULT_MANIFEST_URL = "https://yt-sub-server.pages.dev/subs-manifest.json";
  var listEl = document.getElementById("list");
  var statusEl = document.getElementById("status");
  var sourceEl = document.getElementById("source");
  var currentEl = document.getElementById("current");

  function getVideoIdFromUrl(url) {
    try { return new URL(url).searchParams.get("v"); } catch (e) { return null; }
  }

  function countCues(vtt) {
    var m = vtt.match(/-->/g);
    return m ? m.length : 0;
  }

  // Manifest 一筆可能是舊格式字串（只有 VTT 網址），
  // 或新格式物件 { vtt, publishedAt }。兩種都吃。
  function normalizeEntry(entry, manifestUrl) {
    if (typeof entry === "string") {
      try { return { vttUrl: new URL(entry, manifestUrl).href, publishedAt: null }; }
      catch (e) { return { vttUrl: entry, publishedAt: null }; }
    }
    if (entry && typeof entry === "object") {
      var raw = entry.vtt || entry.url || entry.file || null;
      var vttUrl = null;
      if (raw) {
        try { vttUrl = new URL(raw, manifestUrl).href; } catch (e) { vttUrl = raw; }
      }
      return {
        vttUrl: vttUrl,
        publishedAt: entry.publishedAt || entry.uploadDate || entry.date || null,
        title: entry.title || null,
        author: entry.channel || entry.author || null
      };
    }
    return { vttUrl: null, publishedAt: null };
  }

  function formatDate(iso) {
    if (!iso) return null;
    // "2026-12-04" 或 "2026-12-04T..." -> 2026/12/04
    var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + "/" + m[2] + "/" + m[3];
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return d.getFullYear() + "/" +
      String(d.getMonth() + 1).padStart(2, "0") + "/" +
      String(d.getDate()).padStart(2, "0");
  }

  function fetchJson(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  function fetchTitle(videoId) {
    var oembed = "https://www.youtube.com/oembed?url=" +
      encodeURIComponent("https://www.youtube.com/watch?v=" + videoId) + "&format=json";
    return fetch(oembed).then(function (r) {
      if (!r.ok) throw new Error("oEmbed HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      return { title: d.title || videoId, author: d.author_name || "" };
    }).catch(function () {
      return { title: videoId, author: "" };
    });
  }

  // oEmbed 沒有上傳日期，manifest 也沒寫時才去抓影片頁面解析。
  // 抓不到就回傳 null，畫面只顯示「上傳日期未知」，不亂猜日期。
  function fetchUploadDate(videoId) {
    return fetch("https://www.youtube.com/watch?v=" + videoId)
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(function (html) {
        var m = html.match(/"uploadDate"\s*:\s*"([^"]+)"/) ||
          html.match(/"publishDate"\s*:\s*"([^"]+)"/);
        return m ? formatDate(m[1]) : null;
      })
      .catch(function () { return null; });
  }

  function load() {
    listEl.innerHTML = "";
    statusEl.textContent = "載入中…";
    statusEl.style.display = "block";
    currentEl.style.display = "none";

    chrome.storage.sync.get(["manifestUrl"], function (items) {
      var manifestUrl = (items.manifestUrl || "").trim() || DEFAULT_MANIFEST_URL;
      var usedDefault = !(items.manifestUrl || "").trim();
      sourceEl.textContent = "字幕清單來源：" + manifestUrl +
        (usedDefault ? "（預設，未在設定頁另外填寫）" : "");

      // 1) server manifest；2) 內附 manifest（只取影片 ID，不用它裡面的範例網址）
      var serverP = fetchJson(manifestUrl).catch(function () { return null; });
      var bundledP = fetch(chrome.runtime.getURL("subs-manifest.json"))
        .then(function (r) { return r.json(); }).catch(function () { return null; });

      Promise.all([serverP, bundledP]).then(function (results) {
        var serverManifest = results[0];
        var bundledManifest = results[1];
        var videos = {}; // id -> { serverVtt, bundled, publishedAt, title, author }

        if (serverManifest) {
          Object.keys(serverManifest).forEach(function (id) {
            var e = normalizeEntry(serverManifest[id], manifestUrl);
            videos[id] = videos[id] || {};
            videos[id].serverVtt = e.vttUrl;
            if (e.publishedAt) videos[id].publishedAt = e.publishedAt;
            if (e.title) videos[id].title = e.title;
            if (e.author) videos[id].author = e.author;
          });
        }
        if (bundledManifest) {
          Object.keys(bundledManifest).forEach(function (id) {
            var e = normalizeEntry(bundledManifest[id], manifestUrl);
            videos[id] = videos[id] || {};
            videos[id].bundled = true;
            if (e.publishedAt && !videos[id].publishedAt) videos[id].publishedAt = e.publishedAt;
            if (e.title && !videos[id].title) videos[id].title = e.title;
            if (e.author && !videos[id].author) videos[id].author = e.author;
          });
        }

        var ids = Object.keys(videos).sort();
        if (!ids.length) {
          statusEl.textContent = serverManifest === null
            ? "讀不到字幕清單，請檢查設定頁的 manifest 網址，或按重新整理再試一次。"
            : "目前沒有任何影片有字幕。";
          return;
        }
        statusEl.style.display = "none";

        // 先知道目前分頁是不是其中一支，再一起畫出來
        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
          var currentId = tabs && tabs[0] ? getVideoIdFromUrl(tabs[0].url || "") : null;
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
            img.addEventListener("error", function () { img.style.display = "none"; });
            a.appendChild(img);

            var textDiv = document.createElement("div");
            textDiv.className = "text";
            var titleDiv = document.createElement("div");
            titleDiv.className = "title";
            titleDiv.textContent = v.title || id; // 先顯示 ID 或 manifest 標題，oEmbed 抓到再換
            var metaDiv = document.createElement("div");
            metaDiv.className = "meta";
            metaDiv.textContent = "載入中…";
            textDiv.appendChild(titleDiv);
            textDiv.appendChild(metaDiv);
            a.appendChild(textDiv);
            li.appendChild(a);
            listEl.appendChild(li);

            var vttUrl = v.serverVtt || chrome.runtime.getURL("subs/" + id + ".zh-Hant.vtt");
            var cueP = fetch(vttUrl).then(function (r) {
              if (!r.ok) throw new Error("VTT HTTP " + r.status);
              return r.text();
            }).then(countCues).catch(function () { return null; });

            // 上傳日期：manifest 有就直接用，沒有才去影片頁面抓
            var dateP = v.publishedAt
              ? Promise.resolve(formatDate(v.publishedAt))
              : fetchUploadDate(id);

            Promise.all([fetchTitle(id), cueP, dateP]).then(function (res) {
              var info = res[0];
              var cues = res[1];
              var uploadDate = res[2];
              titleDiv.textContent = v.title || info.title;
              var parts = [];
              if (v.author || info.author) parts.push(v.author || info.author);
              parts.push(uploadDate ? "上傳：" + uploadDate : "上傳日期未知");
              if (cues !== null) parts.push(cues + " 句字幕");
              parts.push(id);
              metaDiv.textContent = parts.join(" · ");
              var tag = document.createElement("span");
              tag.className = "tag" + (v.serverVtt ? "" : " bundled");
              tag.textContent = v.serverVtt
                ? (v.bundled ? "server・內附" : "server")
                : "內附";
              metaDiv.appendChild(tag);
            });
          });
        });
      });
    });
  }

  document.getElementById("refresh").addEventListener("click", load);
  document.getElementById("settings").addEventListener("click", function () {
    chrome.runtime.openOptionsPage();
  });
  load();
})();
