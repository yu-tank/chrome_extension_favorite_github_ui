const PAT_KEY = "githubPat";

const patInputEl = document.getElementById("patInput");
const patSaveEl = document.getElementById("patSave");
const patMessageEl = document.getElementById("patMessage");

function showMessage(text, isError = false) {
  patMessageEl.textContent = text || "";
  patMessageEl.className = "pat-message " + (isError ? "pat-error" : "muted");
}

async function loadPat() {
  const data = await chrome.storage.local.get([PAT_KEY]);
  patInputEl.value = data[PAT_KEY] || "";
}

async function savePat() {
  const token = (patInputEl.value || "").trim();
  if (!token) {
    showMessage("PATを入力してください。", true);
    return;
  }
  await chrome.storage.local.set({ [PAT_KEY]: token });
  showMessage("保存しました。");
}

patSaveEl.addEventListener("click", savePat);
loadPat();
