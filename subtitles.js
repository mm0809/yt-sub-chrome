// Shared by the popup and the Manifest V3 service worker.
const SubtitleSource = (() => {
  "use strict";

  const defaultUrl = "https://yt-sub-server.opmm0809.workers.dev/api/videos";

  async function request(url) {
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return response;
  }

  function normalize(entry, base) {
    if (typeof entry === "string") entry = { vtt: entry };
    const paths = entry.versions || { auto: entry.vtt || entry.url || entry.file };
    const versions = {};
    for (const [version, path] of Object.entries(paths)) {
      if (path) versions[version] = new URL(path, base).href;
    }
    return {
      versions,
      cueCounts: entry.cueCounts,
      title: entry.title,
      author: entry.channel || entry.author,
      publishedAt: entry.publishedAt || entry.uploadDate || entry.date
    };
  }

  function connect(setting) {
    const url = new URL((setting || "").trim() || defaultUrl);
    const isApi = /\/api\/videos\/?$/.test(url.pathname);
    if (isApi) url.pathname = url.pathname.replace(/\/$/, "");

    async function list() {
      const data = await (await request(url)).json();
      const entries = isApi ? data.videos.map(video => [video.id, video]) : Object.entries(data);
      return Object.fromEntries(entries.map(([id, entry]) => [id, normalize(entry, url)]));
    }

    async function subtitles(id) {
      let video;
      if (isApi) {
        const detail = new URL(url);
        detail.pathname += "/" + encodeURIComponent(id);
        const entry = await (await request(detail)).json();
        video = normalize(entry, url);
      } else {
        video = (await list())[id];
      }
      if (!video || !Object.keys(video.versions).length) throw new Error("Video not found");

      const tracks = await Promise.all(Object.entries(video.versions).map(async ([key, path]) => {
        const response = await request(path);
        return [key, await response.text()];
      }));
      return Object.fromEntries(tracks);
    }

    return { url: url.href, list, subtitles };
  }

  return { connect };
})();
