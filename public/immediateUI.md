---
title: Immediate UI Modeって知ってる？
tags:
  - WebAuthn
  - パスキー
  - Chrome
  - Next.js
  - 認証
private: false
updated_at: ''
id: null
organization_url_name: https://qiita.com/organizations/dwango
slide: false
ignorePublish: true
---

この記事は [ドワンゴ Advent Calendar 2026](https://qiita.com/advent-calendar/2026/dwango) 13 日目の記事です。

# はじめに

icep1anetです。ドワンゴ1年目でエンジニアをやってます。

アドベントカレンダー初参加なので温かい目で見てください。

皆さん、最近ウェブサイトを使っていてログインが面倒だな～と思ったことはありませんか？

え？ない？あ、そうですか...

僕は例に漏れずドパガキなので、ウェブサイトなどで何か操作をしようとするとログイン画面に飛ばされてログインをするという操作が煩わしく感じてしまいます。

そんな面倒なログインをした後でも元居たページに戻してくれないユーザーアンフレンドリーなウェブサイトをたまに見かけます。

そんなウェブサイトを運営してる人にこそ是非この記事を見て、ユーザがもっとドパれるような実装をしてほしいなと思います。

# Immediate UI modeとは？

ある日ネットサーフィンをしていると、こんな記事を見かけました

https://developer.chrome.com/blog/webauthn-immediate-ui

なんと画面遷移なしでログインできる仕組みがあるではありませんか！

すごい！！画面遷移なしでログインできる！！新時代だ！！

そう感じた僕は実際にやってみることにしました

# ベースになるショッピングサイトを作る

Immediate UI modeはログインページへ遷移する前にログインする機能なので、試すにはログインが必要な操作を持つサイトが要ります。そこでショッピングサイトのモック「Dopa Store」を作りました。

## 仕様

- 会員登録はメールアドレスとパスワード
- パスキーは任意で、ログイン後にマイページから追加する
- カートは誰でも使える
- お気に入りと購入手続きにはログインが必要

商品は8件の固定データで、カートとお気に入りはlocalStorageに保存しています。決済は実際には行われません。

## 技術スタック

| 項目 | 使ったもの |
|---|---|
| フレームワーク | Next.js(App Router) |
| UI | shadcn/ui、Tailwind CSS |
| 認証 | Supabase Auth(メールアドレスとパスワード、パスキー) |
| セッション | @supabase/ssr(Cookie) |
| ツールのバージョン管理 | mise(Node.jsとpnpm) |

最近流行の(?)supabaseを使ってみることにしました。

supabaseはexperimentalながら[パスキーに対応](https://supabase.com/docs/guides/auth/passkeys?queryGroups=language&language=js)しているため、認証回りはすべてSupabase Authに任せています。

実装に入る前にローカル環境では事前に設定ファイルでパスキーを有効にしておきます。

```jsonc:supabase/config.jsonc
"passkey": {
  "enabled": true
},
"webauthn": {
  "rp_display_name": "Dopa Store",
  "rp_id": "localhost",
  "rp_origins": ["http://localhost:3000"]
},
```

## 会員登録

会員登録は `signUp()` を呼ぶだけです。

![dopa-signup.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/92cf9b23-4f94-4376-92c7-ea0f6add6915.png)

```ts:src/lib/webauthn-client.ts
const { data, error } = await supabaseBrowser().auth.signUp({ email, password });
```

ローカルの設定ではメールアドレスの確認が無効なので、`signUp()` が成功するとそのままログイン状態になります。

## ログインページ

ログインページにはログイン方法を2つ用意しました。

1. メールアドレスとパスワードのフォーム
2. 「パスキーでログイン」ボタン。通常のWebAuthnの呼び出しで、QRコードやセキュリティキーも選べる

![dopa-signin.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/df8487fe-3a7a-4e51-a767-22b23bb9ae90.png)

```tsx:src/app/signin/sign-in-form.tsx
async function handlePasskeyClick() {
  if (pending) return;
  // WebAuthn の呼び出しは同時に1つだけ。待ち受け中の Conditional UI を止める。
  conditionalAbort.current?.abort();
  setError(null);
  setPending(true);
  const result = await signInWithModal();
  setPending(false);
  handleResult(result, "passkey");
}
```

パスキーのログインはImmediate UI modeでも同じ処理を使うので、あとでまとめて説明します。

## パスキーの登録

パスキーはマイページから追加します。

「パスキーを追加」を押すと、supabase-jsの `registerPasskey()` を呼ぶことでパスキーを登録します。

![dopa-passkey.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/1ffe2248-2e99-4e97-825a-c0ab8b255faf.png)

```ts:src/lib/webauthn-client.ts
const { error } = await supabaseBrowser().auth.registerPasskey();
```

こうして登録したパスキーは、メールアドレスを入力しなくても使えます。ブラウザが端末の中から、このサイトのパスキーを探し出せるためです。こうしたパスキーを`discoverable credential`と呼びます。このあとのImmediate UI modeは、discoverable credentialだけを候補に出します。

ここまでで、メールアドレスとパスワードで登録でき、パスキーも使える普通のECサイトができました。

![dopa-top.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/c3563238-ee97-491a-9e2f-8ed50458a496.png)



# Immediate UI modeを組み込む

## Immediate UI modeとは

`navigator.credentials.get()` に `uiMode: 'immediate'` を渡すと、ブラウザは次のどちらかをすぐに行います。

- この端末にパスキーか保存済みパスワードがあれば、アカウント選択のダイアログを出す
- どちらもなければ、何も表示せずに `NotAllowedError` で失敗する

```js
const credential = await navigator.credentials.get({
  publicKey: {
    challenge, // サーバーが生成した値
    rpId: 'example.com',
  },
  password: true, // 保存済みパスワードも候補に入れる
  uiMode: 'immediate',
});
```

Dopa Storeに組み込むと、未ログインの状態で出るダイアログはこうなります。

<!-- TODO: public/assets/Screenshot 2026-12-12 044040.png をQiitaにアップロードして貼る -->

### 通常の呼び出しとの違い

`uiMode` を付けない通常の呼び出しでは、端末にパスキーがないとき、ブラウザは別の端末のパスキーを使うためのQRコードやセキュリティキーの案内を出します。パスキーを持っていない人にとっては閉じるしかない画面です。

Immediate UI modeはこの画面を出さずに失敗します。そのためサイト側は「失敗したら今までどおりログインページへ進める」と書くだけで済みます。

### Conditional UIとの違い

ログインページに置いたConditional UIとは、呼び出すきっかけが違います。

| | Conditional UI | Immediate UI mode |
|---|---|---|
| きっかけ | 入力欄にフォーカスしたとき | ボタンやリンクを押したとき |
| 置く場所 | ログインページのフォーム | ログインページへ遷移する前のボタン |
| 指定 | `mediation: 'conditional'` | `uiMode: 'immediate'` |
| 認証情報がないとき | 候補が出ないだけ | すぐに `NotAllowedError` |

2つは置く場所が違うので併用できます。

### パスキーでもパスワードでも使える

Immediate UI modeはパスキー専用の機能ではありません。`password: true` を付けると、パスワードマネージャーに保存されたパスワードも同じダイアログの候補になります。パスキーを導入していないサイトでも、パスワードを保存している人はその場でログインできるということです。

Dopa Storeで試すと次のようになりました。

| この端末にあるもの | ダイアログに出るもの |
|---|---|
| 保存済みパスワードだけ | パスワードの行 |
| パスキーと保存済みパスワード | パスキーの行だけ |
| どちらもない | 何も出ず、ログインページへ遷移する |

同じアカウントにパスキーとパスワードの両方があるとき、候補は2行にならず、パスキーの1行にまとめられました。ユーザーがダイアログで選ぶのはアカウントで、パスキーとパスワードのどちらを使うかは選べません。

<!-- TODO: パスキーの1行だけが出ているダイアログのスクリーンショットを貼る。パスワードだけのときのダイアログも撮って並べる -->

この挙動は現行のドキュメントには書かれていません。Origin Trialのときの[告知ブログ](https://developer.chrome.com/blog/webauthn-immediate-mediation-ot)に、アカウントごとに1行にまとめてパスキーを優先するという趣旨の記述があり、手元のChromeはそのとおりに動きました。仕様で決まっていることではないので、今後変わる可能性はあります。

パスワードでログインしたい人は、ダイアログを閉じてログインページのフォームを使うことになります。

<!-- TODO: パスワードだけ保存した状態で試したときの体験(本人確認を求められたか、パスキーと見分けがついたか)を書き足す -->

### 対応状況

2026年12月時点で対応しているのは、ChromeやEdgeなどのChromium系ブラウザだけです。SafariとFirefoxは対応していません。

W3Cの仕様への追加もまだ議論中です。Chromeの出荷時の文書(Intent to Ship)はWebKitの立場を "Negative" と記載しています。[仕様のissue](https://github.com/w3c/webauthn/issues/2228)では、認証情報がないとすぐ失敗する設計だと、サイトが「この人はパスキーを持っていない」と知れてしまうというプライバシー上の指摘が出ています。Chrome側は、ダイアログが出たかどうかは別の方法でも検出できると反論しており、合意には至っていません。

そのため、今後APIの形が変わる可能性はあります。それでも、後述の機能検出を通してから呼べば、未対応のブラウザでは今までどおりの動きになります。

## Googleが推奨する使い方

Googleの[UXガイド](https://developer.chrome.com/docs/identity/ux-quick-signins)によるとImmediate UI Modeの使い方として、例を4つ挙げています。

1. ヘッダーの「ログイン」リンク
2. ECサイトの「購入手続きへ」ボタン
3. お気に入りやブックマークなどの小さな操作
4. 記事の「続きを読む」(ペイウォール)

どれも、成功すればページを遷移せずに操作を続けられ、失敗すれば今までどおりログインページへ進みます。

同ガイドは避ける使い方も2つ挙げています。

1つ目はログインページの中の「ログイン」ボタンです。ログインページに来るのは、この端末に認証情報がない人か、スマートフォンなど別の端末のパスキーを使いたい人です。Immediate UI modeはQRコードもセキュリティキーの案内も出さないので、こうした人がボタンを押しても何も起きません。

2つ目はパスワード変更の前などに行う再認証です。再認証では `allowCredentials` で本人のパスキーに絞りますが、Immediate UI modeは `allowCredentials` を指定できません。指定しないと、ログイン中とは別のアカウントを選べてしまいます。

## 組み込む場所

今回は4つの例のうち1から3を実装しました。

| 操作 | 成功したとき | 認証情報がないとき |
|---|---|---|
| ヘッダーの「ログイン」 | その場でログイン状態になる | ログインページへ |
| 商品の「お気に入り」 | ログインして、そのままお気に入りに追加 | ログインページへ。ログイン後は元のページに戻る |
| カートの「購入手続きへ」 | ログインページを経由せず購入手続きへ | ログインページへ。ログイン後は購入手続きに進む |

処理の流れは3つとも同じです。

```mermaid
flowchart TD
    A[ログインが必要な操作をクリック] --> B{ログイン済み?}
    B -- はい --> Z[操作を実行]
    B -- いいえ --> C{Immediate UIに対応?}
    C -- はい --> D[navigator.credentials.get]
    C -- いいえ --> F[ログインページへ遷移]
    D -- パスキーを選択 --> E1[署名を検証]
    D -- パスワードを選択 --> E2[パスワードを検証]
    D -- NotAllowedError --> F
    E1 --> Z
    E2 --> Z
```

## Immediate UI Mode対応可否の検出

現状だとChromeしかImmediate UI Modeに対応していないため、実際に呼ぶ前にブラウザがImmediate UI modeに対応しているかを調べます。

```ts:src/lib/webauthn-client.ts
export async function isImmediateUiSupported(): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !window.PublicKeyCredential ||
    !PublicKeyCredential.getClientCapabilities
  ) {
    return false;
  }
  try {
    const capabilities = (await PublicKeyCredential.getClientCapabilities()) as Record<
      string,
      boolean
    >;
    return capabilities.immediateGet === true;
  } catch {
    return false;
  }
}
```

:::note alert
この確認は省略できません。未対応のブラウザは `uiMode` を無視して通常の呼び出しとして処理するので、パスキーを持っていない人に認証用QRコードの画面が出てしまいます。
:::

## チャレンジを受け取る

パスキーの認証に使うチャレンジをSupabase Authから受け取ります。

```ts:src/lib/webauthn-client.ts
async function startPasskeyLogin(): Promise<{
  challengeId: string;
  publicKey: PublicKeyCredentialRequestOptions;
}> {
  const { data, error } = await supabaseBrowser().auth.passkey.startAuthentication();
  if (error || !data) {
    throw new Error("ログインの準備に失敗しました。");
  }
  return {
    challengeId: data.challenge_id,
    publicKey: PublicKeyCredential.parseRequestOptionsFromJSON(
      data.options as PublicKeyCredentialRequestOptionsJSON,
    ),
  };
}
```

supabase-jsには1行でログインできる `signInWithPasskey()` もありますが、渡せるオプションは `mediation` と `signal` だけで、`uiMode` と `password` を渡せません。そこで2段階のAPIを使い、あいだの `navigator.credentials.get()` を自分で呼びます。

返ってくるオプションは `challenge`、`timeout`、`rpId`、`userVerification` の4つで、`allowCredentials` は入っていません。Immediate UI modeは空でない `allowCredentials` を `NotAllowedError` で拒否するので、この形がそのまま使えます。

パスキーの登録とログインページは1行のAPIで済ませたので、`navigator.credentials` を自分で呼ぶのはアプリの中でここだけです。

## Immediate UI modeで呼ぶ

```ts:src/lib/webauthn-client.ts
export async function signInWithImmediateUi(): Promise<SignInResult> {
  if (!(await isImmediateUiSupported())) {
    return { status: "unsupported" };
  }
  try {
    const { challengeId, publicKey } = await startPasskeyLogin();
    const options: ImmediateCredentialRequestOptions = {
      publicKey,
      password: true,
      uiMode: "immediate",
      // signal は渡さない。Immediate UI はプログラムからの中断を受け付けない。
    };
    const credential = await navigator.credentials.get(options);

    // ユーザーが選んだのがパスキーかパスワードかで、検証先が変わる
    if (credential instanceof PublicKeyCredential) {
      return await verifyPasskeyLogin(challengeId, credential);
    }
    if (isPasswordCredential(credential)) {
      return await signInWithPassword(credential.id, credential.password);
    }
    return { status: "not-allowed" };
  } catch (error) {
    return toResult(error);
  }
}
```

戻り値は2種類あります。ユーザーが選んだアカウントがパスキーなら `PublicKeyCredential` が返り、保存済みパスワードなら `type` が `"password"` の認証情報が返ります。どちらの認証になるかはブラウザが決めるため、認証コードは両方を受けられるようにしておきます。パスワードの場合は `id` にメールアドレス、`password` にパスワードが入っているので、ログインフォームと同じ `signInWithPassword()` にそのまま渡します。

失敗は区別できません。「認証情報がない」場合も「ユーザーがダイアログを閉じた」場合も同じ `NotAllowedError` になります。そのためどちらの場合も同じ行き先、つまりログインページへ進めます。

`uiMode` と `password` はTypeScriptの標準の型定義にまだ入っていなかったので型を足しました。

```ts:src/lib/webauthn-client.ts
type ImmediateCredentialRequestOptions = CredentialRequestOptions & {
  uiMode?: "immediate";
  /** 保存済みパスワードも候補に入れる */
  password?: boolean;
};
```

## 署名の検証

パスキーが選ばれた場合は、署名をSupabase Authに送って検証してもらいます。

```ts:src/lib/webauthn-client.ts
async function verifyPasskeyLogin(
  challengeId: string,
  credential: PublicKeyCredential,
): Promise<SignInResult> {
  const { data, error } = await supabaseBrowser().auth.passkey.verifyAuthentication({
    challengeId,
    credential: credential.toJSON() as CredentialJSON,
  });
  if (error || !data?.user) {
    return {
      status: "error",
      message: error ? messageFor(error, "ログインに失敗しました。") : "ログインに失敗しました。",
    };
  }
  return { status: "signed-in", email: data.user.email ?? "" };
}
```

検証に成功すると、supabase-jsがセッションをCookieに保存します。同じチャレンジをもう一度送ると検証に失敗して `webauthn_challenge_not_found` エラーが返されます。

## カスタムフックにまとめる

ここまでの処理を、ログインが必要な操作の直前に呼ぶフックにまとめました。

```ts:src/lib/use-require-sign-in.ts
export function useRequireSignIn() {
  const user = useSessionUser();
  const router = useRouter();
  const pathname = usePathname();

  return useCallback(
    async (options?: { returnTo?: string }): Promise<string | null> => {
      if (user) return user.email;

      const result = await signInWithImmediateUi();
      switch (result.status) {
        case "signed-in":
          toast.success("ログインしました");
          // ヘッダーなどサーバーで描画している部分を更新する
          router.refresh();
          return result.email;
        case "error":
          toast.error(result.message);
          return null;
        default: {
          // unsupported / not-allowed: 通常のログインページへ
          const returnTo = options?.returnTo ?? pathname;
          router.push(`/signin?returnTo=${encodeURIComponent(returnTo)}`);
          return null;
        }
      }
    },
    [user, router, pathname],
  );
}
```

このフックはログイン済みならすぐにメールアドレスを返します。未ログインならImmediate UI modeを試し、成功すればメールアドレスを返し、失敗するとログインページへ遷移します。

呼び出し側は戻り値から認証状態を確認できます。

お気に入りボタンの例

```tsx:src/components/favorite-button.tsx
async function handleClick() {
  if (pending) return;
  setPending(true);
  const email = await requireSignIn();
  setPending(false);
  if (!email) return;

  const added = toggleFavorite(email, productId);
  toast(added ? "お気に入りに追加しました" : "お気に入りから外しました");
}
```

購入手続きボタンの例

```tsx:src/app/cart/cart-view.tsx
async function handleCheckout() {
  if (pending) return;
  setPending(true);
  const email = await requireSignIn({ returnTo: "/checkout" });
  setPending(false);
  if (email) router.push("/checkout");
}
```

:::note info
`navigator.credentials.get()` はクリックなどのユーザー操作の中から呼ぶ必要があります。ページを開いたときに自動で呼ぶことはできません。
:::

## パスワードを保存してもらう

Immediate UI modeの候補に出るパスワードは、パスワードマネージャーに保存されたものだけです。そこで、会員登録とログインに成功したときにブラウザへ保存を促すようにしました。

```ts:src/lib/webauthn-client.ts
export async function offerToSavePassword(email: string, password: string): Promise<void> {
  const PasswordCredential = (
    window as unknown as { PasswordCredential?: PasswordCredentialConstructor }
  ).PasswordCredential;
  if (!PasswordCredential) return;
  try {
    await navigator.credentials.store(new PasswordCredential({ id: email, password }));
  } catch {
    // 保存を断られても、ログイン自体は成功している
  }
}
```

`PasswordCredential` はChromium系のブラウザにしかないので、存在を確認してから呼んでいます。

## 制約

[実装ガイド](https://developer.chrome.com/docs/identity/immediate-ui-mode)に書かれている制約をまとめます。

| 制約 | 内容 |
|---|---|
| ユーザー操作が必要 | クリックなどのイベントの中で呼ぶ |
| `allowCredentials` は使えない | 空でないリストを渡すと `NotAllowedError` |
| `signal` は使えない | プログラムからダイアログを閉じられない |
| シークレットウィンドウ | 認証情報があっても常に `NotAllowedError` |
| 失敗の理由は区別できない | 「認証情報がない」と「ユーザーが閉じた」が同じエラーになる |

下の3つは、サイトがユーザーの認証情報の有無を探れないようにするための制約です。

開発中はシークレットウィンドウの制約に注意が要ります。シークレットウィンドウではパスキーを登録してあってもダイアログが出ないので、通常のウィンドウで確認してください。

<!-- TODO: 上の制約のうち、自分で実際に踏んだものがあれば体験として書き足す -->

# おわりに

chromeしか対応してないところがデメリットかなと思いますがchromeしか使わない僕にとってはメリットしかないImmediate UI Modeの紹介でした。

ウェブサイトのコンバージョン率向上のためにも、ユーザのUX向上のためにも、ドパガキへのドーパミン供給のためにもすべてのウェブサイトが導入してくれるといいなと思います。

最後までご覧いただきありがとうございました。

# 参考

- [Streamlined sign-in: Immediate UI mode is now available](https://developer.chrome.com/blog/webauthn-immediate-ui)
- [Immediate UI mode for logins](https://developer.chrome.com/docs/identity/immediate-ui-mode)
- [UX patterns for Immediate UI mode](https://developer.chrome.com/docs/identity/ux-quick-signins)
- [Quick sign-ins with immediate UI mode](https://developer.chrome.com/docs/modern-web-guidance/guides/security/quick-sign-ins)
- [w3c/webauthn: 最初の提案 #2228](https://github.com/w3c/webauthn/issues/2228)
- [w3c/webauthn: 仕様のPR #2291](https://github.com/w3c/webauthn/pull/2291)
- [SimpleWebAuthn: Support Immediate UI #780](https://github.com/MasterKale/SimpleWebAuthn/issues/780)
