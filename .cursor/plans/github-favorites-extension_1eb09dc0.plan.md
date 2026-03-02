---
name: github-favorites-extension
overview: PAT/APIを使わず、現在タブのURLを起点にGitHubリポジトリを抽出してお気に入り管理（追加/削除/並び替え/新規タブで開く）を行うChrome拡張に変更します。GitHub以外のページでもポップアップは利用でき、即座にお気に入り遷移可能にします。
todos:
  - id: remove-auth-search
    content: PAT設定とGitHub API検索関連のUI/ロジックを削除する
    status: pending
  - id: implement-url-parse-only
    content: 現在タブURLからGitHub owner/repo を抽出し、抽出できた場合のみ登録候補を表示する
    status: pending
  - id: keep-cross-site-availability
    content: GitHub以外のページでもポップアップを開ける状態を維持し、既存お気に入りから即遷移できるようにする
    status: pending
  - id: keep-favorites-features
    content: お気に入りの追加/削除/ドラッグ&ドロップ並び替え/永続化を維持する
    status: pending
  - id: add-github-like-icons
    content: GitHubらしいテイストの拡張アイコン（16/48/128）を作成し manifest に設定する
    status: pending
  - id: manual-test
    content: GitHubページ・非GitHubページ双方で主要フローを手動確認する
    status: pending
isProject: false
---

# GitHub Favorites Extension Plan

## 実装方針

- Manifest V3のポップアップ拡張として、全サイト上でポップアップを利用可能にする。
- ポップアップ起動時に `chrome.tabs.query` でアクティブタブURLを取得し、URL文字列のパースのみで `github.com/<owner>/<repo>` を抽出する。
- GitHub API呼び出し、PAT入力/保存、検索UIはすべて削除する。
- GitHub URLを抽出できたときだけ「現在のページ」セクションに登録候補を表示する。
- お気に入りは `chrome.storage.sync` に配列で保存し、クリックで `chrome.tabs.create` により新規タブで即遷移する。
- 削除は各行の削除ボタン、並び替えはHTML5 Drag & Dropで実装し、順序を保存する。

## 変更ファイル

- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/manifest.json](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/manifest.json)`
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.html](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.html)`
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.css](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.css)`
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.js](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.js)`
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/options.html](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/options.html)`（削除対象）
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/options.css](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/options.css)`（削除対象）
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/options.js](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/options.js)`（削除対象）
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/icons/icon16.png](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/icons/icon16.png)`
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/icons/icon48.png](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/icons/icon48.png)`
- `[/Users/tanakayuu/workspace/chrome_extension_favorite_repository/icons/icon128.png](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/icons/icon128.png)`

## データモデル

- `favoriteRepos: Array<{ fullName: string; htmlUrl: string; description: string }>`
- `chrome.storage.sync` のキー: `favoriteRepos`

## 動作フロー

```mermaid
flowchart TD
  popupOpen[PopupOpen] --> activeTab[GetActiveTabUrl]
  activeTab --> parseRepo{ParseGithubRepoFromUrl}
  parseRepo -->|yes| showDetected[ShowDetectedRepositoryCandidate]
  parseRepo -->|no| showNoRepo[ShowNoRepositoryMessage]
  showDetected --> addFavorite[AddToFavorites]
  showNoRepo --> renderList[RenderFavoriteList]
  addFavorite --> saveSync[SaveToStorageSync]
  saveSync --> renderList[RenderFavoriteList]
  renderList --> openNewTab[OpenInNewTabImmediately]
  renderList --> removeItem[RemoveFavorite]
  renderList --> dragSort[DragAndDropSort]
  removeItem --> saveSync
  dragSort --> saveSync
```



## テスト観点

- GitHubリポジトリページでポップアップを開くと自動検出候補が表示される。
- 検索UIが存在しないこと（要件どおり削除されていること）。
- お気に入りクリックで新規タブが開く。
- 削除後に再表示しても消えている。
- 並び替え後にポップアップ再オープンしても順序が保持される。
- GitHub以外のページでは自動検出が出ず、お気に入り一覧から即遷移できる。
- ツールバーと拡張一覧で GitHubらしいアイコン（16/48/128）が表示される。

