# WebAuthn Immediate UI mode の記事企画

Chrome 149で入った `navigator.credentials.get({ uiMode: 'immediate' })` を紹介するQiita記事と、そのサンプルアプリの企画資料。

起点の記事: https://developer.chrome.com/blog/webauthn-immediate-ui

| ファイル | 内容 |
|---|---|
| [research.md](research.md) | 一次情報のまとめ、制約、対応状況、出典 |
| [app-spec.md](app-spec.md) | サンプルアプリの仕様、認証方式の提案、フォルダ構成 |
| [article-outline.md](article-outline.md) | 記事の構成、タイトル案、AIの話の扱い |

## 決めてほしいこと

1. フォルダ名は `examples/` のままでよいか
2. AIの話の扱い。案A(エージェント実験をして柱にする)か案B(導入の小ネタ)か
3. 公開デプロイするか
4. 応用アイデア(app-spec.md 第7節)のどれを作るか
