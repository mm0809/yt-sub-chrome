// YT 中文字幕 - popup
// 點工具列圖示時，列出目前有哪些影片有繁體中文字幕，
// 每支影片顯示縮圖、標題、頻道、上傳日期、字幕句數。
// 字幕全部來自字幕 server 的 manifest（設定頁填的網址，
// 沒填就用預設的 Cloudflare Pages）。v1.3.0 起不再內附字幕。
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

  // Manifest 一筆可能是舊格式字串（只有 VTT 網址）、
  // 新格式物件 { vtt, publishedAt }，
  // 或 v1.4.0 起的多版本物件 { versions: { auto, whisper, ... }, publishedAt }。
  // 三種都吃；多版本時把每個版本的網址都回傳。
  function resolveUrl(raw, manifestUrl) {
    try { return new URL(raw, manifestUrl).href; } catch (e) { return raw; }
  }

  function normalizeEntry(entry, manifestUrl) {
    if (typeof entry === "string") {
      return { vttUrl: resolveUrl(entry, manifestUrl), versions: null, publishedAt: null };
    }
    if (entry && typeof entry === "object") {
      var out = {
        vttUrl: null,
        versions: null,
        publishedAt: entry.publishedAt || entry.uploadDate || entry.date || null,
        title: entry.title || null,
        author: entry.channel || entry.author || null
      };
      if (entry.versions && typeof entry.versions === "object") {
        out.versions = {};
        Object.keys(entry.versions).forEach(function (k) {
          if (entry.versions[k]) out.versions[k] = resolveUrl(entry.versions[k], manifestUrl);
        });
        var vKeys = Object.keys(out.versions);
        out.vttUrl = out.versions.auto || (vKeys.length ? out.versions[vKeys[0]] : null);
      } else {
        var raw = entry.vtt || entry.url || entry.file || null;
        out.vttUrl = raw ? resolveUrl(raw, manifestUrl) : null;
      }
      return out;
    }
    return { vttUrl: null, versions: null, publishedAt: null };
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
    // manifest 抓最新版，不要用快取：server 的 _headers 本來給
    // max-age=3600，之前按「重新整理」拿到的還是舊清單。
    return fetch(url, { cache: "no-store" }).then(function (r) {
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

      fetchJson(manifestUrl).then(function (serverManifest) {
        var videos = {}; // id -> { serverVtt, publishedAt, title, author }

        if (serverManifest) {
          Object.keys(serverManifest).forEach(function (id) {
            var e = normalizeEntry(serverManifest[id], manifestUrl);
            videos[id] = {
              serverVtt: e.vttUrl,
              versions: e.versions,
              publishedAt: e.publishedAt || null,
              title: e.title || null,
              author: e.author || null
            };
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

            // 句數：多版本時每個版本各抓一次，分開顯示
            //（例如「自動 2,907 句 · Whisper 1,835 句」）；
            // 單一版本時跟以前一樣只顯示一個數字。
            var cueP;
            if (v.versions) {
              var vKeys = Object.keys(v.versions);
              var labels = { auto: "自動", whisper: "Whisper" };
              cueP = Promise.all(vKeys.map(function (k) {
                return fetch(v.versions[k], { cache: "no-store" }).then(function (r) {
                  if (!r.ok) throw new Error("VTT HTTP " + r.status);
                  return r.text();
                }).then(countCues).catch(function () { return null; });
              })).then(function (counts) {
                var parts = [];
                vKeys.forEach(function (k, i) {
                  if (counts[i] !== null) parts.push((labels[k] || k) + " " + counts[i] + " 句");
                });
                return parts.length ? parts.join(" · ") : null;
              });
            } else {
              cueP = v.serverVtt
                ? fetch(v.serverVtt, { cache: "no-store" }).then(function (r) {
                    if (!r.ok) throw new Error("VTT HTTP " + r.status);
                    return r.text();
                  }).then(countCues).catch(function () { return null; })
                : Promise.resolve(null);
            }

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
              // cues 是數字（單一版本）或字串（多版本已組好文字）
              if (cues !== null) parts.push(typeof cues === "string" ? cues + "字幕" : cues + " 句字幕");
              parts.push(id);
              metaDiv.textContent = parts.join(" · ");
              var tag = document.createElement("span");
              tag.className = "tag";
              tag.textContent = "server";
              metaDiv.appendChild(tag);
            });
          });
        });
      }).catch(function () {
        statusEl.textContent = "讀不到字幕清單，請檢查設定頁的 manifest 網址，或按重新整理再試一次。";
      });
    });
  }

  document.getElementById("refresh").addEventListener("click", load);
  document.getElementById("settings").addEventListener("click", function () {
    chrome.runtime.openOptionsPage();
  });
  load();
})();
