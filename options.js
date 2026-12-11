var input = document.getElementById("manifestUrl");
var status = document.getElementById("status");
chrome.storage.sync.get(["manifestUrl"], function (items) {
  input.value = items.manifestUrl || "";
});
document.getElementById("save").addEventListener("click", function () {
  chrome.storage.sync.set({ manifestUrl: input.value.trim() }, function () {
    status.textContent = "已儲存，重新整理 YouTube 頁面後生效。";
    setTimeout(function () { status.textContent = ""; }, 3000);
  });
});
