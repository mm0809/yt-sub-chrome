// Popup 和 Service Worker 共用相同的唯讀 API 用戶端。
const SubtitleSource = (() => {
  function normalize(input) {
    const url = new URL(input.trim());
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !/^\/(?:api(?:\/videos)?\/?)?$/.test(url.pathname)
    ) {
      throw new Error("請輸入 HTTPS 伺服器根網址或 /api/videos 網址");
    }
    return url.origin;
  }

  async function configured() {
    const { apiOrigin } = await chrome.storage.local.get("apiOrigin");
    return apiOrigin ? connect(normalize(apiOrigin)) : null;
  }

  function connect(origin) {
    const base = new URL(origin).origin + "/api";
    async function request(path) {
      const response = await fetch(base + path, {
        cache: "no-store",
        credentials: "omit",
        redirect: "error",
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response;
    }

    async function list() {
      const { videos } = await (await request("/videos")).json();
      return Object.fromEntries(videos.map((video) => [video.id, video]));
    }

    async function load(id) {
      if (!/^[\w-]{11}$/.test(id)) throw new Error("無效的影片 ID");
      const video = await (await request("/videos/" + id)).json();
      if (video.id !== id) throw new Error("影片 ID 不符");
      // 固定使用同一 API 的下載路徑，不接受伺服器指定的任意網址。
      const tracks = await Promise.allSettled(
        Object.keys(video.versions).map(async (key) => {
          const response = await request(
            "/subtitles/" + id + "?version=" + encodeURIComponent(key),
          );
          const text = await response.text();
          if (!/^\uFEFF?WEBVTT\b/.test(text)) throw new Error("字幕格式錯誤");
          return [key, text];
        }),
      );
      const versions = Object.fromEntries(
        tracks.filter((t) => t.status === "fulfilled").map((t) => t.value),
      );
      if (!Object.keys(versions).length) throw new Error("無可用字幕");
      return { versions, defaultVersion: video.defaultVersion };
    }
    return { list, load, subtitles: async (id) => (await load(id)).versions };
  }
  return { connect, normalize, configured };
})();
