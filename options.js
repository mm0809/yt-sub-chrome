const address = document.getElementById("address");
const statusEl = document.getElementById("status");
chrome.storage.local.get("apiOrigin").then(({ apiOrigin }) => {
  if (!address.value) address.value = apiOrigin || "";
});
async function save(value) {
  try {
    if (value) {
      const apiOrigin = SubtitleSource.normalize(value);
      await chrome.storage.local.set({ apiOrigin });
      address.value = apiOrigin;
    } else {
      await chrome.storage.local.remove("apiOrigin");
      address.value = "";
    }
    statusEl.textContent =
      (value ? "已儲存。" : "已停用字幕查詢。") + "請重新整理影片頁面。";
  } catch {
    statusEl.textContent =
      "未儲存。請確認使用 HTTPS 根網址或 /api/videos，且不含帳密或查詢參數。";
  }
}
document.getElementById("form").onsubmit = (e) => {
  e.preventDefault();
  save(address.value.trim());
};
document.getElementById("clear").onclick = () => save("");
