---
title: Immediate UI modeって知ってる？
tags:
  - WebAuthn
  - パスキー
  - Chrome
  - Next.js
  - 認証
private: false
updated_at: '2026-12-13T00:01:59+09:00'
id: ca79f518d88e5dcba6d6
organization_url_name: dwango
slide: false
ignorePublish: false
posting_campaign_uuid: null
agreed_posting_campaign_term: false
---

この記事は [ドワンゴ Advent Calendar 2026](https://qiita.com/advent-calendar/2026/dwango) 13 日目の記事です。

icep1anetです。ドワンゴ1年目でエンジニアをやってます。

アドベントカレンダー初参加なので温かい目で見てください。

# はじめに

皆さん、最近ウェブサイトを使っていてログインが面倒だな～と思ったことはありませんか？

え？ない？あ、そうですか...

僕は例に漏れずドパガキなので、ウェブサイトなどで何か操作をしようとするとログイン画面に飛ばされてログインをするという操作が煩わしく感じてしまいます。

そんな面倒なログインをした後でも元居たページに戻してくれないユーザーアンフレンドリーなウェブサイトをたまに見かけます。

そんなウェブサイトを運営してる人にこそ是非この記事を見て、ユーザーがもっとドパれるような実装をしてほしいなと思います。

# Immediate UI modeとは？

ある日ネットサーフィンをしていると、こんな記事を見かけました。

https://developer.chrome.com/blog/webauthn-immediate-ui

なんと画面遷移なしでログインできる仕組みがあるではありませんか！

すごい！！画面遷移なしでログインできる！！新時代だ！！

そう感じた僕は実際にやってみることにしました。

# ベースになるショッピングサイトを作る

Immediate UI modeはログインページへ遷移する前にログインする機能なので、試すにはログインが必要な操作を持つサイトが要ります。そこでショッピングサイトのモック「Dopa Store」を作りました。

## 仕様

- 会員登録はメールアドレスとパスワード
- パスキーは任意で、ログイン後にマイページから追加する
- カートは誰でも使える
- お気に入りと購入手続きにはログインが必要
- 商品データはモックデータ

## 技術スタック

| 項目 | 使ったもの |
|---|---|
| フレームワーク | Next.js(App Router) |
| UI | shadcn/ui、Tailwind CSS |
| 認証 | Supabase Auth |
| セッション | @supabase/ssr(Cookie) |
| ツールのバージョン管理 | mise(Node.jsとpnpm) |

最近流行の(?)Supabaseを使ってみることにしました。

Immediate UI mode自体はパスワード認証だけでも使用できますが最近はセキュリティにうるさいのでパスキーを導入することにしました。

Supabaseはexperimentalながら[パスキーに対応](https://supabase.com/docs/guides/auth/passkeys?queryGroups=language&language=js)しているため、認証回りはすべてSupabase Authに任せています。

実装に入る前にローカル環境では設定ファイルでパスキーを有効にしておきます。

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

ログインページには以下の2つのログイン方法を用意しました。

1. メールアドレスとパスワードでのログイン
2. パスキーでログイン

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


## パスキーの登録

パスキーはマイページから追加できるようにしました。

「パスキーを追加」を押すと、supabase-jsの `registerPasskey()` を介してパスキーを登録できます。

![dopa-passkey.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/1ffe2248-2e99-4e97-825a-c0ab8b255faf.png)

```ts:src/lib/webauthn-client.ts
const { error } = await supabaseBrowser().auth.registerPasskey();
```

こうして登録したパスキーは、メールアドレスを入力しなくても使えます。ブラウザが端末の中から、このサイトのパスキーを探し出せるためです。こうしたパスキーを`discoverable credential`と呼びます。このあとのImmediate UI modeは、discoverable credentialだけを候補に出します。

ここまでで、メールアドレスとパスワードで登録でき、パスキーも使える普通のECサイトができました。

![dopa-top.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/c3563238-ee97-491a-9e2f-8ed50458a496.png)



# Immediate UI modeを組み込む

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

### 通常の呼び出しとの違い

`uiMode` を付けない通常の呼び出しでは、端末にパスキーがないとき、ブラウザは別の端末のパスキーを使うためのQRコードやセキュリティキーの案内を出します。パスキーを持っていない人にとっては閉じるしかない画面です。

Immediate UI modeはこの画面を出さずに失敗します。そのためサイト側は「失敗したら今までどおりログインページへ進める」と書くだけで済みます。

### パスキーでもパスワードでも使える

Immediate UI modeはパスキー専用の機能ではありません。`password: true` を付けると、パスワードマネージャーに保存されたパスワードもログイン候補になります。パスキーを導入していないサイトでも、パスワードを保存している人はその場でログインできるということです。

ただし、今回検証した範囲ではパスキーとパスワード認証のどちらも登録している場合、どちらが使用されるかはブラウザ側で制御されているみたいでした。

> 同じアカウントに対して複数のパスワード マネージャーのパスワードとパスキーの両方が見つかった場合、ブラウザはパスキーを優先します。同じアカウントに対して異なるプロバイダのパスキーが複数存在する場合、最後に使用されたパスキーが優先されます。

https://developer.chrome.com/blog/webauthn-immediate-mediation-ot?hl=ja#a_step-by-step_flow_for_immediate_mediation

そのため、認証情報を取得した後にどの認証方法を使用したかの確認が必要です。

## 実装箇所

今回は3か所に実装しました。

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

## Immediate UI mode対応可否の検出

現状だと限られたブラウザしかImmediate UI modeに対応していないため、実際に呼ぶ前にブラウザがImmediate UI modeに対応しているかを調べる必要があります。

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

supabase-jsには1行でログインできる `signInWithPasskey()` もありますが、渡せるオプションは `mediation` と `signal` だけで、`uiMode` と `password` を渡せません。そこで、 今回は `navigator.credentials.get()` を直に呼ぶことで対処します。

返ってくるオプションは `challenge`、`timeout`、`rpId`、`userVerification` の4つで、`allowCredentials` は入っていません。Immediate UI modeは空でない `allowCredentials` を `NotAllowedError` で拒否するので、この形がそのまま使えます。

## Immediate UI modeを呼ぶ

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

    // 返ってきた認証情報の type で、検証先を分ける
    switch (credential?.type) {
      case "public-key":
        return await verifyPasskeyLogin(challengeId, credential as PublicKeyCredential);
      case "password": {
        const { id, password } = credential as PasswordCredentialLike;
        return await signInWithPassword(id, password);
      }
      default:
        return { status: "not-allowed" };
    }
  } catch (error) {
    return toResult(error);
  }
}
```

さて、実際にImmediate UI modeを呼ぶ部分です。[パスキーでもパスワードでも使える](#パスキーでもパスワードでも使える) で説明したようにパスワードかパスキーどちらかの値がくるためどちらも受け入れられるようにしておく必要があります。

返ってきた認証情報は `type` で見分けることができます。パスキーなら `"public-key"`で、保存済みパスワードなら `"password"` が値として入っています。

パスワードの場合は `id` にメールアドレス、`password` にパスワードが入っているので、ログインフォームと同じ `signInWithPassword()` にそのまま渡します。

パスキーの場合はそのまま `verifyPasskeyLogin()` にチャレンジを渡してパスキー認証を行います。

ちなみに、Immediate UI modeは失敗を区別できません。「認証情報がない」場合も「ユーザーがダイアログを閉じた」場合も同じ `NotAllowedError` になります。そのためどちらの場合もログインページへ遷移させます。

補足: `uiMode` と `password` はTypeScriptの標準の型定義にまだ入っていなかったので型定義を追加しました。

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

ここまでの処理を、ログインが必要な操作の直前に呼ぶフックにまとめておきます。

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

呼び出し側は戻り値から認証状態を確認することでその後の処理の制御をしやすくしています。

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

# 実際にやってみた

### パスワードでログイン

まずはパスワードだけを保存した状態で、ヘッダーの「ログイン」を押してみます。

![password-login.gif](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/cf887f81-29e6-4dd1-b7b7-8a33fef3f87f.gif)

よくあるダイアログが出てきました。ログインボタンを押すだけでログインが完了してとても便利です。

### パスキーでログイン

次に、同じアカウントにパスキーを登録してからもう一度やってみます。

![passkey-login.gif](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/fa986ce1-6e1e-499b-b3a1-aaa2b2b959d6.gif)

今度はログインボタンを押すとTouch IDが要求されました。パスワードかパスキーかの選択は出てこず、どうやらブラウザ側で制御されているみたいです。(パスキーがある場合はパスキーを優先？)

### カートから購入手続きへ

次は未ログインのままカートにアイテムを追加してカートの一覧画面から購入手続きボタンを押した場合です。

![cart-login.gif](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/952d51cc-d4d5-44f0-a3e6-8d9984518670.gif)

こちらも同様にログインページを挟まずに、途中でパスキー認証が要求され、ログインが完了して無事に支払い画面へ遷移できました。

### お気に入りに追加

未ログインのまま商品のハートを押した場合です。

![favorite-login.gif](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/c34228de-c14a-4d2c-9887-c63f3f4165a9.gif)

こちらも通常であればログイン画面に遷移する場合が多いですが、Immediate UI modeではその場でログインしてそのままお気に入りに追加できます。

### ダイアログを閉じたとき

最後に、ダイアログの「閉じる」を押した場合です。つまり、明示的にImmediate UI modeでのログインを拒否、もしくは非対応ブラウザでの挙動です。

![fail-immediate-ui-login.gif](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/ecfb78b2-38f2-4ed5-a546-f8a7144d74ad.gif)

こちらは今までどおりログインページへ遷移します。この辺の挙動については任意で調整できるので会員登録を促すモーダルを用意したりすることもできそうですね。

# 注意点

### 対応状況

実はこの機能、まだWeb標準に取り入れられてません。W3C(Web技術の標準化団体)で議論している途中で、2026年12月時点で対応しているのは、ChromeやEdgeなどのChromium系ブラウザだけです。

特に反対しているのはAppleです。Immediate UI modeは、パスキーがなければすぐに失敗します。裏を返すと、サイト側は失敗したかどうかを見るだけで「この人はパスキーを持っていない」と分かってしまいます。Appleはこれを[プライバシーの問題だと指摘](https://github.com/w3c/webauthn/issues/2228)しています。

Appleも「ログインを楽にする」という目的には賛成していて、別の形のAPIを推しています。話し合いはまだ続いているので、SafariやFirefoxで使えるようになるかは分かりません。

### Googleが推奨する使い方

Googleの[UXガイド](https://developer.chrome.com/docs/identity/ux-quick-signins)によるとImmediate UI modeの使い方として、例を4つ挙げています。

1. ヘッダーの「ログイン」リンク
2. ECサイトの「購入手続きへ」ボタン
3. お気に入りやブックマークなどの小さな操作
4. 記事の「続きを読む」(ペイウォール)

どの例でも、成功すればページ遷移なしに操作を続けられるためユーザー体験の向上につながります。

同ガイドは避ける使い方も2つ挙げています。

1つ目は**ログインページ**の中の「ログイン」ボタンです。ログインページに来るのは、この端末に認証情報がない人か、スマートフォンなど別の端末のパスキーを使いたい人です。Immediate UI modeはQRコードもセキュリティキーの案内も出さないので、こうした人がボタンを押しても何も起きません。

2つ目はパスワード変更の前などに行う再認証です。再認証では `allowCredentials` で本人のパスキーに絞りますが、Immediate UI modeは `allowCredentials` を指定できません。指定しないと、ログイン中とは別のアカウントを選べてしまいます。

### 既存のパスワード自動入力/Conditional UIとの違い

ちなみに、既存のよくあるログイン画面での補助UIとしてブラウザのパスワード自動入力があります。

また、そのほかにもConditional UIというものもあり、こちらはパスワード自動入力と同じように入力欄の候補にパスキーを出す仕組みです。

パスワード自動入力はブラウザが勝手にやってくれますが、Conditional UIはサイト側の実装が必要です。具体的には下のように入力欄の `autocomplete` に `webauthn` を足します。

```tsx:src/app/signin/sign-in-form.tsx
<Input
  name="email"
  type="email"
  // "webauthn" を付けると、オートフィルの候補にパスキーが出る
  autoComplete="username webauthn"
/>
```

そしてページを開いたときに、`mediation: 'conditional'` を指定してパスキーの要求を出しておきます。Dopa Storeではsupabase-jsの `signInWithPasskey()` に指定を渡すだけで済みました。

```ts:src/lib/webauthn-client.ts
const { data, error } = await supabaseBrowser().auth.signInWithPasskey({
  options: { mediation: "conditional", signal },
});
```

これらはそれぞれ呼び出すきっかけや補完してくれる対象が違います。

![conditional-ui.png](https://qiita-image-store.s3.ap-northeast-1.amazonaws.com/0/3296286/20526597-7266-4c29-8cd3-e65d74cf1857.png)

| | パスワード自動入力 | Conditional UI | Immediate UI mode |
|---|---|---|---|
| きっかけ | 入力欄にフォーカスしたとき | 入力欄にフォーカスしたとき | ボタンやリンクを押したとき |
| 候補に出るもの | 保存済みパスワード | パスキー | パスキーまたは保存済みパスワード |
| 置く場所 | ログインページのフォーム | ログインページのフォーム | ログインページへ遷移する前のボタン |
| サイト側の実装 | 不要 | `autocomplete` と `mediation: 'conditional'` | `uiMode: 'immediate'` |
| 認証情報がないとき | 候補が出ない | 候補が出ない | `NotAllowedError`を返す |

そのため、3つとも併用して導入することができます。

# おわりに

Chromium系しか対応してないところがデメリットかなと思いますがChromeしか使わない僕にとってはメリットしかないImmediate UI modeの紹介でした。

ウェブサイトのコンバージョン率向上のためにも、ユーザーのUX向上のためにも、ドパガキへのドーパミン供給のためにもすべてのウェブサイトが導入してくれるといいなと思います。

最後までご覧いただきありがとうございました。

# 参考

- [Streamlined sign-in: Immediate UI mode is now available](https://developer.chrome.com/blog/webauthn-immediate-ui)
- [Immediate UI mode for logins](https://developer.chrome.com/docs/identity/immediate-ui-mode)
- [UX patterns for Immediate UI mode](https://developer.chrome.com/docs/identity/ux-quick-signins)
- [Quick sign-ins with immediate UI mode](https://developer.chrome.com/docs/modern-web-guidance/guides/security/quick-sign-ins)
- [SimpleWebAuthn: Support Immediate UI #780](https://github.com/MasterKale/SimpleWebAuthn/issues/780)
