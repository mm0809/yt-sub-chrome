var input = document.getElementById("manifestUrl");
var statusEl = document.getElementById("status");
chrome.storage.sync.get(["manifestUrl"], function (items) {
  input.value = items.manifestUrl || "";
});
document.getElementById("save").addEventListener("click", function () {
  chrome.storage.sync.set({ manifestUrl: input.value.trim() }, function () {
    statusEl.textContent = "已儲存，重新整理 YouTube 頁面後生效。";
    setTimeout(function () { statusEl.textContent = ""; }, 3000);
  });
});
