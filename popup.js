const FAVORITES_KEY = "favoriteRepos";
const PAT_KEY = "githubPat";
const REPO_URL_PATTERN = /^https:\/\/github\.com\/([^/]+)\/([^/?#]+)(?:[/?#].*)?$/;
const IGNORED_SEGMENTS = new Set(["settings", "issues", "pulls", "actions", "projects", "security", "wiki", "network", "pulse", "releases", "tags", "branches", "commits", "compare", "search", "discussions"]);

const detectedRepoEl = document.getElementById("detectedRepo");
const favoritesListEl = document.getElementById("favoritesList");
const patSettingsEl = document.getElementById("patSettings");
const patFetchEl = document.getElementById("patFetch");
const patMessageEl = document.getElementById("patMessage");
const prPanelEl = document.getElementById("prPanel");
const myPrListEl = document.getElementById("myPrList");
const reviewPrListEl = document.getElementById("reviewPrList");

let favorites = [];
let dragSourceIndex = -1;

function showPatMessage(text, isError = false) {
  patMessageEl.textContent = text || "";
  patMessageEl.className = "pat-message " + (isError ? "pat-error" : "muted");
}

async function loadPat() {
  const data = await chrome.storage.local.get([PAT_KEY]);
  return (data[PAT_KEY] || "").trim();
}

async function githubFetch(pat, path) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${pat}`,
      "X-GitHub-Api-Version": "2022-11-28"
    }
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  if (!res.ok) {
    const err = new Error(body?.message || res.statusText || `HTTP ${res.status}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return body;
}

async function getCurrentUser(pat) {
  const user = await githubFetch(pat, "/user");
  return user?.login || null;
}

async function fetchOpenPrsSearch(pat, query) {
  const encoded = encodeURIComponent(query);
  const data = await githubFetch(pat, `/search/issues?q=${encoded}&per_page=100`);
  return Array.isArray(data?.items) ? data.items : [];
}

async function fetchAndShowPrs() {
  const token = await loadPat();
  if (!token) {
    showPatMessage("PATを設定してください。PAT設定ボタンから設定画面を開けます。", true);
    return;
  }
  showPatMessage("取得中...");
  prPanelEl.hidden = true;
  myPrListEl.innerHTML = "";
  reviewPrListEl.innerHTML = "";

  try {
    const login = await getCurrentUser(token);
    if (!login) {
      showPatMessage("ユーザー情報を取得できませんでした。", true);
      return;
    }

    const [myPrs, reviewPrs] = await Promise.all([
      fetchOpenPrsSearch(token, `is:pr is:open author:${login}`),
      fetchOpenPrsSearch(token, `is:pr is:open review-requested:${login}`)
    ]);

    renderPrList(myPrListEl, myPrs, "自分が作成したPRはありません。");
    renderPrList(reviewPrListEl, reviewPrs, "レビュー依頼のPRはありません。");
    prPanelEl.hidden = false;
    showPatMessage("");
  } catch (e) {
    const status = e.status;
    let msg = e.message || "取得に失敗しました。";
    if (status === 401) msg = "PATが無効です。トークンを確認してください。";
    else if (status === 403) msg = "アクセスが拒否されました（レート制限の可能性があります）。";
    showPatMessage(msg, true);
  }
}

function renderPrList(container, items, emptyLabel) {
  container.innerHTML = "";
  if (!items.length) {
    const li = document.createElement("li");
    li.className = "pr-empty muted";
    li.textContent = emptyLabel;
    container.appendChild(li);
    return;
  }
  items.forEach((issue) => {
    const repo = issue.repository_url?.replace("https://api.github.com/repos/", "") || "";
    const prUrl = issue.html_url || "";
    const title = issue.title || "(無題)";
    const number = issue.number ? `#${issue.number}` : "";

    const li = document.createElement("li");
    li.className = "pr-item";
    const meta = document.createElement("div");
    meta.className = "pr-meta";
    const titleEl = document.createElement("div");
    titleEl.className = "pr-title";
    titleEl.textContent = title;
    const sub = document.createElement("div");
    sub.className = "pr-sub";
    sub.textContent = repo ? `${repo} ${number}` : number || "";
    meta.append(titleEl, sub);
    li.appendChild(meta);
    const openBtn = document.createElement("button");
    openBtn.className = "small secondary";
    openBtn.textContent = "開く";
    openBtn.addEventListener("click", () => chrome.tabs.create({ url: prUrl }));
    li.appendChild(openBtn);
    container.appendChild(li);
  });
}

function parseRepositoryFavorite(url) {
  const match = (url || "").match(REPO_URL_PATTERN);
  if (!match) return null;

  const owner = match[1];
  const repo = match[2];
  if (!owner || !repo) return null;
  if (repo.endsWith(".git")) return null;
  if (repo === "features" || repo === "topics" || repo === "explore" || repo === "orgs" || repo === "users" || repo === "marketplace") return null;
  if (IGNORED_SEGMENTS.has(repo)) return null;

  return {
    fullName: `${owner}/${repo}`,
    htmlUrl: `https://github.com/${owner}/${repo}`,
    description: "現在のページから取得"
  };
}

async function loadFavorites() {
  const data = await chrome.storage.sync.get([FAVORITES_KEY]);
  favorites = Array.isArray(data[FAVORITES_KEY]) ? data[FAVORITES_KEY] : [];
}

async function saveFavorites() {
  await chrome.storage.sync.set({ [FAVORITES_KEY]: favorites });
}

function isAlreadyFavorite(repoUrl) {
  return favorites.some((repo) => repo.htmlUrl === repoUrl);
}

function appendRepoRow(container, repo, options = {}) {
  const item = document.createElement("li");
  item.className = "repo-item";

  const meta = document.createElement("div");
  meta.className = "repo-meta";
  const name = document.createElement("div");
  name.className = "repo-name";
  name.textContent = repo.fullName;
  const desc = document.createElement("div");
  desc.className = "repo-desc";
  desc.textContent = repo.description || "(説明なし)";
  meta.append(name, desc);

  const actions = document.createElement("div");
  actions.className = "actions";

  if (options.onOpen) {
    const openBtn = document.createElement("button");
    openBtn.className = "small secondary";
    openBtn.textContent = "開く";
    openBtn.addEventListener("click", options.onOpen);
    actions.appendChild(openBtn);
  }

  if (options.onAdd) {
    const addBtn = document.createElement("button");
    addBtn.className = "small";
    addBtn.disabled = isAlreadyFavorite(repo.htmlUrl);
    addBtn.textContent = addBtn.disabled ? "追加済み" : "追加";
    addBtn.addEventListener("click", options.onAdd);
    actions.appendChild(addBtn);
  }

  if (options.onDelete) {
    const deleteBtn = document.createElement("button");
    deleteBtn.className = "small danger";
    deleteBtn.textContent = "削除";
    deleteBtn.addEventListener("click", options.onDelete);
    actions.appendChild(deleteBtn);
  }

  item.append(meta, actions);
  container.appendChild(item);
  return item;
}

async function addFavorite(repo) {
  if (isAlreadyFavorite(repo.htmlUrl)) return;
  favorites.push(repo);
  await saveFavorites();
  renderFavorites();
}

function renderFavorites() {
  favoritesListEl.innerHTML = "";

  if (!favorites.length) {
    const empty = document.createElement("li");
    empty.className = "repo-card muted";
    empty.textContent = "お気に入りはまだありません。";
    favoritesListEl.appendChild(empty);
    return;
  }

  favorites.forEach((repo, index) => {
    const row = appendRepoRow(favoritesListEl, repo, {
      onOpen: async () => {
        await chrome.tabs.create({ url: repo.htmlUrl });
      },
      onDelete: async () => {
        favorites = favorites.filter((item) => item.htmlUrl !== repo.htmlUrl);
        await saveFavorites();
        renderFavorites();
      }
    });

    row.draggable = true;
    row.addEventListener("dragstart", () => {
      dragSourceIndex = index;
      row.classList.add("dragging");
    });
    row.addEventListener("dragend", () => {
      row.classList.remove("dragging");
    });
    row.addEventListener("dragover", (event) => {
      event.preventDefault();
    });
    row.addEventListener("drop", async (event) => {
      event.preventDefault();
      if (dragSourceIndex === -1 || dragSourceIndex === index) return;
      const moved = favorites.splice(dragSourceIndex, 1)[0];
      favorites.splice(index, 0, moved);
      dragSourceIndex = -1;
      await saveFavorites();
      renderFavorites();
    });
  });
}

function showDetectedMessage(message) {
  detectedRepoEl.className = "repo-card muted";
  detectedRepoEl.textContent = message;
}

async function detectCurrentRepository() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const active = tabs[0];
  const favorite = parseRepositoryFavorite(active?.url || "");

  if (!favorite) {
    showDetectedMessage("現在ページはGitHubリポジトリではありません。");
    return;
  }

  detectedRepoEl.className = "";
  detectedRepoEl.innerHTML = "";
  appendRepoRow(detectedRepoEl, favorite, {
    onAdd: async () => {
      await addFavorite(favorite);
    }
  });
}

async function init() {
  await loadFavorites();
  renderFavorites();
  await detectCurrentRepository();

  patSettingsEl.addEventListener("click", () => chrome.runtime.openOptionsPage());
  patFetchEl.addEventListener("click", fetchAndShowPrs);

  const savedPat = await loadPat();
  if (savedPat) {
    await fetchAndShowPrs();
  }
}

init();
