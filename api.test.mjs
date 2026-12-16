import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const id = "Test_Abc-01";
const base = "https://yt-sub-server.opmm0809.workers.dev/api";
const video = {
  id,
  defaultVersion: "manual",
  versions: { auto: "/old", manual: "https://invalid.example/file" },
  cueCounts: { auto: 2, manual: 1 },
};
function client(calls, fail = false) {
  const fetch = async (url, options) => {
    calls.push(url);
    assert.equal(options.credentials, "omit");
    if (fail) return new Response("", { status: 404 });
    if (url === base + "/videos") return Response.json({ videos: [video] });
    if (url === base + "/videos/" + id) return Response.json(video);
    if (url.endsWith("?version=auto")) return new Response("", { status: 503 });
    return new Response("WEBVTT\n\n00:00.000 --> 00:01.000\n字幕");
  };
  return runInNewContext(
    readFileSync(new URL("subtitles.js", import.meta.url), "utf8") +
      "\nSubtitleSource.connect()",
    { URL, fetch },
  );
}

test("影片清單只呼叫一次 API，保留句數", async () => {
  const calls = [];
  const list = await client(calls).list();
  assert.equal(list[id].cueCounts.manual, 1);
  assert.deepEqual(calls, [base + "/videos"]);
});
test("使用 API 版本名稱，個別版本失敗仍可播放", async () => {
  const calls = [];
  const data = await client(calls).load(id);
  assert.equal(data.defaultVersion, "manual");
  assert.deepEqual(Object.keys(data.versions), ["manual"]);
  assert.deepEqual(calls, [
    base + "/videos/" + id,
    base + "/subtitles/" + id + "?version=auto",
    base + "/subtitles/" + id + "?version=manual",
  ]);
});
test("無效 ID 與 404 不啟用其他來源", async () => {
  const calls = [];
  const api = client(calls, true);
  await assert.rejects(api.load("../bad"));
  await assert.rejects(api.load(id), /404/);
  assert.deepEqual(calls, [base + "/videos/" + id]);
});
