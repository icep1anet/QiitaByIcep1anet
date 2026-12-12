# サンプルアプリ仕様

場所: `examples/immediate-login-ui`

状態: ショッピングサイトのモックとして実装済み。応用アイデアは末尾に退避した。

## 1. 目的

ショッピングサイトのモック「Dopa Store」の上で、`uiMode: 'immediate'` を使ったログインを試せるWebアプリ。記事に載せるコードの出どころにする。

商品は実在せず、注文や決済は行わない。

## 2. 画面

| パス | 内容 | ログイン |
|---|---|---|
| `/` | 商品一覧。各商品に「カートに入れる」と「お気に入り」 | 不要 |
| `/products/[id]` | 商品詳細 | 不要 |
| `/cart` | カート。数量変更、削除、「購入手続きへ」 | 不要 |
| `/checkout` | 購入手続き。お届け先と支払い方法は固定のダミー | 必要 |
| `/checkout/complete` | 注文完了(モック) | 不要 |
| `/signin` | ログイン。メールアドレス+パスワードのフォームと「パスキーでログイン」。Immediate UIは使わない | |
| `/signup` | 会員登録。メールアドレスとパスワード | |
| `/account` | マイページ。パスキーの追加と一覧 | 必要 |

ヘッダーは全ページ共通で、カート(点数バッジ付き)と、未ログインなら「ログイン」、ログイン済みなら「マイページ」と「ログアウト」を出す。

カートとお気に入りはブラウザのlocalStorageに保存する。カートはログインなしで使え、お気に入りは会員ごとに分ける。

### 会員登録とパスキーの関係

会員登録はメールアドレスとパスワードで行う。パスキーは任意で、ログイン後にマイページから追加する。

Immediate UIのダイアログには、パスキーと、ブラウザのパスワードマネージャーに保存されたパスワードの両方が並ぶ。そのためパスキーを追加していない会員でも、パスワードを保存していればログインページを経由せずにログインできる。会員登録とログインの成功時には `navigator.credentials.store()` でパスワードの保存を促している。

## 3. Immediate UIを試す場所

ログインが必要な操作は3つあり、どれも同じフック `useRequireSignIn()` を通る。

| 操作 | 成功したとき | 認証情報がないとき |
|---|---|---|
| ヘッダーの「ログイン」 | その場でログイン状態になる | `/signin` へ |
| 商品の「お気に入り」 | ログインして、そのままお気に入りに追加。ページは移動しない | `/signin?returnTo=元のページ` へ |
| カートの「購入手続きへ」 | ログインページを経由せず `/checkout` へ | `/signin?returnTo=/checkout` へ |

```
ログインが必要な操作をクリック
  ├ ログイン済み → そのまま操作を実行
  └ 未ログイン
      ├ immediateGet 非対応 ─────────────┐
      └ 対応                              │
          ├ auth.passkey.startAuthentication()  │
          ├ navigator.credentials.get({ publicKey, password: true, uiMode: 'immediate' })
          │    ├ パスキーを選択 → auth.passkey.verifyAuthentication() → 操作を続行
          │    ├ パスワードを選択 → auth.signInWithPassword() → 操作を続行
          │    └ NotAllowedError ─────────┤
          │                               ▼
          └──────────────────── /signin?returnTo=... へ移動
```

`NotAllowedError` は「この端末にパスキーも保存済みパスワードもない」と「ユーザーがダイアログを閉じた」の両方で起きる。区別できないので、どちらもログインページへ流す。

`/signin` は、Immediate UIを使ってはいけない場所の実例でもある。ここに来るのはこの端末に認証情報がない人か、別の端末のパスキーを使いたい人なので、パスワードのフォームと、QRコードやセキュリティキーを選べる通常のモーダルを出す。

これはGoogleが推奨するパターンのうち、ヘッダーのサインイン、チェックアウト、小さな操作(いいね・ブックマーク)の3つにあたる。

## 4. 技術構成

| 項目 | 選定 | 補足 |
|---|---|---|
| フレームワーク | Next.js 16(App Router)、TypeScript | |
| UI | shadcn/ui(base-nova)、Tailwind CSS 4 | |
| 認証 | Supabase Auth | メールアドレスとパスワード、パスキー(experimental)。`@supabase/supabase-js` 2.120 |
| クライアント | 標準のWebAuthn API | `navigator.credentials.get()` / `create()` は自分で呼ぶ。`parseRequestOptionsFromJSON()` と `toJSON()` を使う |
| セッション | `@supabase/ssr` | Cookie。`src/proxy.ts` がトークンを更新する |
| ツール管理 | mise | Nodeとpnpmのバージョンを固定 |
| パッケージ管理 | pnpm | Supabase CLIもdevDependencyで入れる |

2026-12-12に、自前の認証(`@simplewebauthn/server`、`iron-session`、`users` / `passkeys` テーブル、`/api/auth/*`)からSupabase Authへ置き換えた。

### Supabase Authの使い方

- `supabase/config.jsonc` で `auth.passkey.enabled` を有効にし、`auth.webauthn` に `rp_id: localhost` と `rp_origins: ["http://localhost:3000"]` を設定する
- パスキーの登録は `auth.registerPasskey()`、ログインページのパスキーログインとConditional UIは `auth.signInWithPasskey()` をそのまま使う
- `signInWithPasskey()` は `uiMode` と `password` を渡せない(渡せるのは `mediation` と `signal`)。そのためImmediate UI modeだけは2段階のAPIを使う
  - ログイン: `auth.passkey.startAuthentication()` → `navigator.credentials.get()` → `auth.passkey.verifyAuthentication()`
- 認証用のテーブル、APIルート、マイグレーションは持たない。チャレンジもSupabase Authが保存する(有効期限5分)
- ブラウザから使うのはpublishable keyだけ。secret keyは使わない
- ローカルではメールアドレスの確認が無効なので、`signUp()` の直後にログイン状態になる

### 確認できたこと(模擬パスキーでの `pnpm smoke`)

- 登録オプションは `residentKey: "required"`、`attestation: "none"`
- ログインオプションは `challenge`、`timeout`、`rpId`、`userVerification` だけで、`allowCredentials` はない
- 同じチャレンジの再利用は `webauthn_challenge_not_found`、不正な署名は `webauthn_verification_failed`
- 未登録のcredential IDも `webauthn_verification_failed` になり、不正な署名と区別できない。そのため `signalUnknownCredential()` の呼び出しは外した

## 5. 主なファイル

| ファイル | 内容 |
|---|---|
| `src/lib/webauthn-client.ts` | 機能検出、Immediate UI、Conditional UI、通常モーダル、パスキー追加、パスワードの保存。記事の主役 |
| `src/lib/use-require-sign-in.ts` | ログインが必要な操作の直前に呼ぶフック |
| `src/components/favorite-button.tsx` | フックの使用例(お気に入り) |
| `src/app/cart/cart-view.tsx` | フックの使用例(購入手続きへ) |
| `src/components/quick-sign-in-button.tsx` | フックの使用例(ヘッダーのログイン) |
| `src/app/signin/sign-in-form.tsx` | 通常のログインページ |
| `src/app/signup/sign-up-form.tsx` | 会員登録ページ |
| `src/app/account/` | マイページ。パスキーの追加 |
| `src/lib/supabase/client.ts` / `server.ts` | Supabaseのクライアント。`getSessionUser()` でログイン中の会員を読む |
| `src/proxy.ts` | セッションのトークン更新 |
| `src/lib/products.ts` / `cart.ts` / `favorites.ts` | モックの商品データと、localStorageへの保存 |
| `supabase/config.jsonc` | パスキーの有効化とRP IDの設定 |

## 6. まだやっていないこと

- アカウントとパスキーの削除、パスワードの変更・再設定
- メールアドレスの確認(確認メールは送っていない)
- レート制限。公開デプロイするなら必要
- クリックからチャレンジ取得の `fetch` を挟む今の実装で、ユーザー操作の有効期限に間に合わない場面があるかの検証

## 7. 応用アイデア(保留)

記事を面白くするための案。最小構成が動いてから選ぶ。

- 記事のペイウォール(「続きを読む」)。Googleの推奨パターンのうち未実装の1つ
- やってはいけない使い方をわざと踏むページ。ページ読み込み時の自動呼び出し、`allowCredentials` の指定、機能検出なしでの呼び出しなど
- AIのブラウザ操作エージェントにログインさせてみる。ダイアログはページの外にあり生体認証も要るので、人間が指を置くまで止まるはず、という仮説の検証
- ログインボタンのないサイト。ログインが必要な操作をしたときだけ認証を求める

計測ページ(ログイン方法ごとの所要時間の比較)は不採用。
