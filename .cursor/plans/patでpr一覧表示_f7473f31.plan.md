---
name: PATでPR一覧表示
overview: ポップアップ上でPATを設定し、GitHub APIから「自分が作成したOPEN PR」と「自分がレビューアーのOPEN PR」を取得・表示できるようにします。プライベートリポジトリを含む前提で、PATはchrome.storage.localに保存します。
todos:
  - id: update-manifest-permissions
    content: GitHub API用のhost_permissionsをmanifest.jsonに追加する
    status: completed
  - id: add-pat-ui
    content: popup.htmlにPAT入力/保存/取得トリガーと表示領域を追加する
    status: completed
  - id: implement-pat-and-fetch
    content: popup.jsにPAT保存・ユーザー取得・2種PR検索・表示ロジックを実装する
    status: completed
  - id: style-new-sections
    content: popup.cssにPATフォームとPR一覧のスタイルを追加する
    status: completed
  - id: manual-validation
    content: 正常系とエラー系（401/403）を手動確認する
    status: completed
isProject: false
---

# PAT対応PR表示 実装計画

## 目的

- Chrome拡張のポップアップでPATを入力・保存し、GitHub APIからOPENのPRを2区分で取得して表示する。
  - 自分が作成したPR（OPEN）
  - 自分がレビューアーのPR（OPEN）

## 変更対象ファイル

- [manifest.json](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/manifest.json)
- [popup.html](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.html)
- [popup.css](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.css)
- [popup.js](/Users/tanakayuu/workspace/chrome_extension_favorite_repository/popup.js)

## 実装方針

- `manifest.json` にGitHub APIアクセス用の `host_permissions`（`https://api.github.com/*`）を追加する。
- `popup.html` にPAT入力UIを追加する。
  - PAT入力欄（password）
  - 保存ボタン
  - 取得ボタン（または保存後に自動取得）
  - エラーメッセージ表示領域
- `popup.js` に以下ロジックを追加する。
  - PATを `chrome.storage.local` に保存/読込
  - `GET /user` でログインユーザー名を取得
  - `GET /search/issues?q=is:pr+is:open+author:{login}` で自作OPEN PR取得
  - `GET /search/issues?q=is:pr+is:open+review-requested:{login}` でレビュー担当OPEN PR取得
  - 取得結果を2セクションに分けてリスト表示（タイトル/リポジトリ名/リンク）
  - APIエラー時（401, 403, rate limit等）の明示表示
- `popup.css` に新規UI（入力エリア、PR一覧、空状態、エラー表示）のスタイルを追加する。

## 挙動詳細

- 初回表示時:
  - PAT未保存なら入力ガイドを表示
  - PAT保存済みならPR一覧を取得して表示
- 一覧の各行:
  - PRタイトル
  - `owner/repo`
  - `#number`
  - クリックでPR URLを開く
- 空状態:
  - それぞれの区分でPRがない場合は「該当なし」を表示

## テスト観点

- PAT保存後に再度ポップアップを開いてもPATが再利用される。
- 自分作成OPEN PRが正しく表示される。
- 自分レビュー担当OPEN PRが正しく表示される。
- プライベートリポジトリのPRも表示される（PAT権限が十分な場合）。
- 無効PATで401エラーが表示される。
- レート制限時にエラー内容が表示される。

