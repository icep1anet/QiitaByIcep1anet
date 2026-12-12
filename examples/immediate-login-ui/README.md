# immediate-login-ui

WebAuthn の Immediate UI mode(`navigator.credentials.get({ uiMode: 'immediate' })`)を試すサンプル。

ショッピングサイトのモック(Dopa Store)の上で、ログインが必要な操作をしたときに Immediate UI を試す。この端末にパスキーか保存済みパスワードがあればその場でブラウザのダイアログが出て、ページを離れずにログインできる。どちらもなければ何も表示されず、通常のログインページへ移動する。

会員登録はメールアドレスとパスワードで行う。パスキーは任意で、ログイン後にマイページから追加する。

Immediate UI を試す場所は3つある。

| 操作 | 成功したとき | 認証情報がないとき |
|---|---|---|
| ヘッダーの「ログイン」 | その場でログイン状態になる | ログインページへ |
| 商品の「お気に入り」(ハート) | ログインして、そのままお気に入りに追加 | ログインページへ。ログイン後は元のページに戻る |
| カートの「購入手続きへ」 | ログインページを経由せず購入手続きへ | ログインページへ。ログイン後は購入手続きに進む |

カートに入れるだけならログインは求めない。商品は実在せず、注文や決済は行われない。

## 必要なもの

- [mise](https://mise.jdx.dev/)(Node と pnpm のバージョンを `mise.toml` で固定している)
- Docker(ローカルの Supabase を動かす)
- Chrome 149 以降か Edge。Immediate UI は Chromium 系だけが対応している。他のブラウザでは常にログインページへ移動する

## 起動

```sh
mise install
pnpm install
pnpm db:start          # Supabase を Docker で起動。初回はイメージの取得に数分かかる
cp .env.example .env.local
```

`.env.local` の `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` に、`pnpm db:status` が表示する `PUBLISHABLE_KEY` の値を入れる。

```sh
pnpm dev
```

http://localhost:3000 を開く。`127.0.0.1` ではなく `localhost` で開くこと(パスキーは `supabase/config.jsonc` の `rp_id: localhost` に紐づく)。

## 試し方

1. 「ログイン」→「会員登録」からメールアドレスとパスワードで登録する。ブラウザがパスワードの保存を尋ねたら保存する
2. 右上の「ログアウト」を押す
3. 商品のハートを押す。保存したパスワードがダイアログに出て、ログインと同時にお気に入りに追加される
4. 「マイページ」→「パスキーを追加」でパスキーを作る
5. ログアウトして、カートの「購入手続きへ」を押す。ダイアログにパスキーが出て、ログインページを経由せず購入手続きに進む
6. ダイアログを閉じると、通常のログインページへ移動する
7. シークレットウィンドウで開くと、ダイアログは出ずにログインページへ移動する

メールアドレスの確認メールは送らないので、実在しないアドレスでも登録できる。ほかのサービスで使っているパスワードは入れないこと。

## コマンド

| コマンド | 内容 |
|---|---|
| `pnpm dev` | 開発サーバー |
| `pnpm build` | 本番ビルド |
| `pnpm lint` / `pnpm typecheck` | 静的チェック |
| `pnpm smoke` | Supabase Auth の疎通確認。模擬パスキーで登録からログインまでを通す。Supabase を起動した状態で実行する |
| `pnpm db:start` / `pnpm db:stop` | ローカルの Supabase を起動・停止 |
| `pnpm db:status` | 接続先とキーを表示 |
| `pnpm db:reset` | DB を作り直す(会員とパスキーは消える) |

Supabase Studio は http://127.0.0.1:54323 で開ける。

## 読むところ

| ファイル | 内容 |
|---|---|
| `src/lib/webauthn-client.ts` | 機能検出と `navigator.credentials.get()` の呼び出し。Supabase Auth の2段階 API とつなぐ |
| `src/lib/use-require-sign-in.ts` | ログインが必要な操作の直前に呼ぶフック。Immediate UI を試し、だめならログインページへ流す |
| `src/components/favorite-button.tsx` / `src/app/cart/cart-view.tsx` | フックの使用例(お気に入り、購入手続き) |
| `src/app/signin/sign-in-form.tsx` | 通常のログインページ。ここでは Immediate UI を使わない |
| `src/lib/supabase/` / `src/proxy.ts` | Supabase のクライアントとセッションの更新 |
| `supabase/config.jsonc` | パスキーの有効化と RP ID の設定 |

仕様と調査メモは `../../docs/webauthn-immediate-ui/` にある。

## 注意

- 会員、パスワード、パスキー、セッションは Supabase Auth に任せている。パスキーは experimental な機能で、API が変わる可能性がある
- ローカルの設定ではメールアドレスを確認しない。そのまま公開しないこと
- Windows で Chocolatey などの pnpm が PATH の先にあると、`packageManager` のバージョン切り替えに失敗することがある。`mise exec -- pnpm ...` で実行するか、mise の shims を PATH の先頭に置く
