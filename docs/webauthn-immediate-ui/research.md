# リサーチメモ: WebAuthn Immediate UI mode

調査日: 2026-12-12

記事とサンプルアプリの根拠にする一次情報をまとめる。出典に書かれていなかったことは「未確認」と明記した。

## 1. 何の機能か

`navigator.credentials.get()` に `uiMode: 'immediate'` を渡すと、ブラウザは次のどちらかを即座に行う。

- この端末にパスキーか保存済みパスワードがあれば、アカウント選択ダイアログを出す
- なければ、何も表示せず `NotAllowedError` で reject する

通常のWebAuthn呼び出しは、端末にパスキーがないとQRコード(クロスデバイス)やセキュリティキーの画面を出す。Immediate UI modeはその画面を出さない。サイト側は「ダイアログが出なかった=既存のログイン導線に流せばいい」と判断できる。

Googleはこれを、モバイルアプリの `preferImmediatelyAvailableCredentials` に相当するものと説明している。

Googleが挙げる利点は3つ。

1. 端末に認証情報があれば、ボタンを押した瞬間に提示される
2. なければ静かに失敗するので、メール+パスワードやソーシャルログインにそのまま流せる
3. パスキーとパスワードの区別を見せず「どのアカウントで入るか」だけ選ばせる

## 2. APIの形

```js
const cred = await navigator.credentials.get({
  password: true,            // 保存済みパスワードも候補に入れる(任意)
  publicKey: {
    challenge,               // サーバーが生成
    rpId: 'example.com',
    // allowCredentials は指定しない
  },
  uiMode: 'immediate',       // publicKey と同じ階層に置く
});
```

戻り値は `cred.type` で分岐する。

| `cred.type` | 中身 | サーバーでの処理 |
|---|---|---|
| `'public-key'` | パスキーのアサーション | `cred.toJSON()` を検証エンドポイントへ送り、署名を検証 |
| `'password'` | `cred.id`(ユーザー名)と `cred.password` | パスワード検証エンドポイントへ送る |

### 機能検出

```js
const caps = await PublicKeyCredential.getClientCapabilities();
if (caps.immediateGet) { /* 対応 */ }
```

機能検出は必須。未対応ブラウザは未知の `uiMode` を無視して通常のモーダル(QRコード入り)を出してしまうため、検出せずに呼ぶとユーザーを足止めする。ブラウザ名やバージョン番号では判定しない。

`getClientCapabilities` 自体はChrome 133 / Firefox 135 / Safari 17.4から使える。

### Origin Trial版からの変更

Origin Trial(Chrome 139〜141、延長で144まで)のときは `mediation: 'immediate'` だった。正式版では `uiMode: 'immediate'` に変わり、`mediation: 'immediate'` はもう機能しない。古い解説記事やデモのコードは旧名のままの可能性がある。

名前が変わった理由は今回の調査では確認できなかった(未確認)。w3c/webauthn の PR #2291 のタイトルは "Add Immediate uiMode"。

## 3. 制約

| 制約 | 内容 | 理由 |
|---|---|---|
| ユーザー操作が必須 | クリックなどのイベントハンドラ内で呼ぶ。ページ読み込み時の自動呼び出しは不可。呼び出しはactivationを消費しない | 勝手に認証情報の有無を探らせないため |
| `allowCredentials` 不可 | 空でないリストを渡すと `NotAllowedError` | 特定の認証情報の有無でユーザーを追跡できてしまうため |
| `signal` 不可 | AbortSignalでダイアログを閉じられない。Conditional UIを裏で動かしているなら、そのAbortControllerを先に `abort()` する | サイトがブラウザUIを勝手に消せないようにするため |
| シークレットモード | 常に `NotAllowedError` | 認証情報の有無を推測させないため |
| エラーの区別がつかない | 「認証情報なし」と「ユーザーがダイアログを閉じた」はどちらも `NotAllowedError` | 同上。サイト側はどちらでも同じフォールバックに流す |
| QR・セキュリティキーは出ない | ローカルで使える認証情報だけが対象 | 機能の趣旨 |

対象になる認証情報(Chromeの場合)

- パスキー: Googleパスワードマネージャー、Windows Hello、iCloudキーチェーンに保存されたもの
- パスワード: Googleパスワードマネージャーに保存されたもの

候補の並び順は最終使用時刻、次にアルファベット順。同じアカウントにパスキーとパスワードの両方があればパスキーが優先される(Origin Trial記事の記載。正式版で変わっていないかは未確認)。

iframe内での挙動は未確認。

## 4. 対応状況

| ブラウザ | 状況 |
|---|---|
| Chrome / Edge | 出荷済み。Windows, Mac, Linux, ChromeOS, Android, Android WebView |
| Safari (WebKit) | Intent to Shipの記載では "Negative"。目的には賛同するが、プライバシー面でより良い別形式のAPIを支持しているとのこと |
| Firefox (Gecko) | "No signal" |
| iOS版Chrome | 記載なし |

出荷バージョンは出典によって食い違っている。

| 出典 | 記載 |
|---|---|
| Chromeブログ(2026-05-12) | Chrome 149で導入 |
| Corbadoのブログ | Chrome 148でstable(2026-05-05) |
| blink-devのIntent to Ship(2026-03-06) | 出荷見積もり147 |

記事ではChromeブログの「149」を採用し、機能検出で判定するよう書くのが安全。執筆前にChromeのリリースノートで確認する。

ローカル検証用のフラグは `chrome://flags/#web-authentication-immediate-get`(Origin Trial時代のもの。現行版では不要のはず)。

### Safariが採用していない理由

WebKitの公式ポジションは未確定(standards-positions #504はオープン、ラベルなし)。FirefoxもMozilla側のissueが未審査のまま。Intent to Shipに書かれた "Negative" は、仕様issue(w3c/webauthn #2228)でのApple側の発言を指している。

そのissueでrmondello氏(Appleのパスワード・パスキー担当として知られる。issueページ上に所属表示はない)が述べている内容。

- 懸念はプライバシー。今の設計では、呼び出しがすぐ失敗するかどうかで「この人はこのサイトのパスキーを持っていない」がサイトに伝わる
- 代案は、認証情報がないときにrejectせず、何も返さない形にすること(Conditional UIに近い)。この変更があればAppleは賛同できると思う、と2025年10月に書いている
- 2026年6月、Chromeがそのままstableで出荷したことに対し、Appleの指摘が十分考慮されていないと失望を表明した

Chrome側(kenrb氏)の反論は、ダイアログの表示はPage Visibility以外にもmousemoveの停止やrequestAnimationFrameのタイミングで検出できるので、Apple案でも漏れ方が少し難しくなるだけではないか、というもの。2025年12月時点で合意していない。

まとめると、Safariは「やらない」と決めたわけではなく、API設計の一点で折り合っていない。合意すればAPIの形が変わる可能性があり、合意しなければChromium専用のまま残る。どちらになるかの明言はない。

同じissueでAmazonの開発者がOrigin Trialでサインイン成功率が上がったと報告している。

### 標準化の状況

- W3C WebAuthnの仕様PR #2291はオープンのまま。WebAuthn Level 4の最初の公開草案(2026-09-15)には含まれていない
- W3C TAGのレビューは "unsatisfied" で終了。認証にはフォームよりモーダルのブラウザUIがよい、という前提に同意しなかった
- つまり現状はChromium系だけの機能で、他ブラウザに広がる保証はない

記事ではこの点を隠さず書く。「みんな実装してくれ」と言う以上、Chrome専用であることと、それでも機能検出さえすれば他ブラウザの体験を一切壊さずに足せることをセットで伝える。

## 5. Googleが示すUXパターン

### 推奨: ページ遷移の直前に呼ぶ

1. ヘッダーの「サインイン」リンク。成功したらページを離れずヘッダーをログイン状態に更新。失敗したら通常どおりサインインページへ
2. ECの「購入手続きへ」ボタン。成功したら配送・支払い確認へ直行。失敗したらサインインかゲスト購入へ
3. いいね、ブックマーク、保存などの小さな操作。その場で認証して操作を完了。スクロール位置は動かさない
4. 記事のペイウォール。認証後にリロードなしでぼかしを解除

### アンチパターン

- 専用サインインページの「サインイン」ボタンに付けない。サインインページは「この端末に認証情報がない人」「スマホのパスキーやセキュリティキーを使う人」の最終到達点であり、そこでImmediate UIを使うとQRもセキュリティキーも出ず、押しても何も起きないボタンになる。サインインページでは入力欄にConditional UI(オートフィル)を設定し、ボタンには通常のWebAuthn呼び出しを使う
- 再認証(パスワード変更、支払い方法の編集など)に使わない。再認証では `allowCredentials` で本人の認証情報に絞る必要があるが、Immediate UIでは指定できない。省略すると別アカウントを選べてしまう

### 実装上の推奨(Modern Web Guidance)

- サーバーのオプション生成では `rpId` を明示し、`userVerification: 'preferred'`、`allowCredentials` は含めない
- 検証エンドポイントはパスキー用とパスワード用の2つ
- パスキーの検証でcredential IDがDBになければ404を返し、クライアントは `PublicKeyCredential.signalUnknownCredential({ rpId, credentialId })` を呼んでパスワードマネージャー側の不要なパスキーを掃除させる。`rpId` はサーバーが返した値を使い、`location.hostname` で代用しない
- フォールバックでインラインフォームを出したら最初の入力欄にフォーカスを移す。状態変化は `role="status"` で通知する

## 6. ライブラリの対応

| ライブラリ | 状況 |
|---|---|
| `@simplewebauthn/browser` | `startAuthentication()` に専用オプションはない(Issue #780がオープン)。v14.2系のドキュメントに `overrideGetOptions` コールバックで `opts.uiMode = 'immediate'` を足す例がある。`@ts-ignore` が必要 |
| `@simplewebauthn/server` | 検証側は通常のアサーション検証と同じなので変更不要 |
| better-auth の passkey プラグイン | 内部はSimpleWebAuthn。Immediate UIへの対応は確認できなかった(未確認) |
| Auth.js の Passkey プロバイダ | experimental扱い |
| `webauthn-polyfills` | `getClientCapabilities` や `parseRequestOptionsFromJSON` の補完用。Googleが推奨 |

`password: true` を併用すると戻り値が `PasswordCredential` になる場合がある。`startAuthentication()` がそれを扱えるかは未確認。

## 7. 既存の日本語記事

「Immediate UI mode」「uiMode immediate」でQiita・Zennを探したが、今回の検索では見つからなかった。検索ツールの制約でサイト指定ができなかったため、執筆前にQiitaとZennのサイト内検索でもう一度確認する。見つかった場合は差別化のために、動くデモと応用アイデアの比重を上げる。

英語圏の解説

- Corbado: WebAuthn Immediate Mediation explained / Passkey Login: Immediate Mode(ベンダーブログなので製品宣伝を含む)
- Authsignal: What is passkey immediate mediation?(旧名称ベース)

## 8. AIエージェントとログインの話(ラフにあった論点)

ラフの「AIが使えないサイトが増えた、Cloudflareにブロックされる」の裏付けになりそうな情報。

- Cloudflareはボット管理で、署名付きリクエスト(Web Bot Auth)で名乗ったエージェントを識別する方向に進んでいる。認識されていないエージェントは通常のボットと同じ扱いになる
- CloudflareのAccount Abuse Protectionは、認識済みのAIアシスタントによるログイン・登録リクエストを区別して表示するようになった
- AWS Bedrock AgentCore BrowserがWeb Bot Authに対応(プレビュー)
- Browserbaseは「人間かどうか」より「信頼できるアクセス主体かどうか」に判定軸が移ると主張(@IT 2026-06-26の記事)
- CAPTCHAがAIエージェントを止められていないというベンチマークや論文も出ている(GIGAZINE 2026-10-26、"Broken Gates" 論文)。検索結果からの孫引きなので、引用するなら原文を読む

注意点。Immediate UI modeとAIエージェントを直接結びつけた一次情報は見つからなかった。この機能はユーザー操作と生体認証を前提にしており、エージェントが単独でログインを完了させるための仕組みではない。記事でこの話を使うなら「エージェントがログインで詰まる場面で、人間が指1本で通してあげられる」という位置づけにするのが事実に合う。詳細は記事骨格の「AIの話の扱い」を参照。

## 9. 出典

一次情報(Google)

- [Streamlined sign-in: Immediate UI mode is now available](https://developer.chrome.com/blog/webauthn-immediate-ui)(2026-05-12、今回の起点記事)
- [Immediate UI mode for logins](https://developer.chrome.com/docs/identity/immediate-ui-mode)(実装ガイド)
- [UX patterns for Immediate UI mode](https://developer.chrome.com/docs/identity/ux-quick-signins)(2026-09-30公開)
- [Quick sign-ins with immediate UI mode](https://developer.chrome.com/docs/modern-web-guidance/guides/security/quick-sign-ins)(Modern Web Guidance)
- [Origin trial: WebAuthn immediate mediation for frictionless sign-in](https://developer.chrome.com/blog/webauthn-immediate-mediation-ot)(2025-08-19、旧API名)
- [Modernize authentication with passkeys, digital credentials, and more](https://developer.chrome.com/blog/io26-web-identity?hl=en)(I/O 2026のまとめ。未読)
- 公式デモ: https://identity.chrome.dev/immediate-ui-mode
- 旧デモ: https://deephand.github.io/webauthn-immediate-demo/

標準化

- [Intent to Ship: Web Authentication Immediate UI mode](https://groups.google.com/a/chromium.org/g/Blink-dev/c/iSxAYX0hCwI)(後半の返信は読めていない)
- [Explainer](https://github.com/w3c/webauthn/wiki/Explainer:-WebAuthn-immediate-mediation)
- [仕様PR #2291](https://github.com/w3c/webauthn/pull/2291) / [最初の提案 #2228](https://github.com/w3c/webauthn/issues/2228)
- [TAGレビュー #1092](https://github.com/w3ctag/design-reviews/issues/1092)
- [ChromeStatus](https://chromestatus.com/feature/5164322780872704)
- [WebKitのポジション #504](https://github.com/WebKit/standards-positions/issues/504) / [Mozillaのポジション #1239](https://github.com/mozilla/standards-positions/issues/1239)

ライブラリ

- [SimpleWebAuthn Issue #780: Support Immediate UI](https://github.com/MasterKale/SimpleWebAuthn/issues/780)
- [SimpleWebAuthn: Options Overrides](https://simplewebauthn.dev/docs/advanced/browser/options-overrides)
- [better-auth passkeyプラグイン](https://better-auth.com/docs/plugins/passkey)
- [Auth.js Passkeyプロバイダ](https://authjs.dev/getting-started/providers/passkey)
- [webauthn-polyfills](https://github.com/MasterKale/webauthn-polyfills)
- [GoogleChrome/modern-web-guidance-src Issue #3725](https://github.com/GoogleChrome/modern-web-guidance-src/issues/3725)(公式サンプルに機能検出が抜けているという指摘)

解説記事

- [Corbado: WebAuthn Level 4](https://www.corbado.com/blog/webauthn-level-4)
- [Corbado: WebAuthn Immediate Mediation explained](https://www.corbado.com/blog/webauthn-immediate-mediation)
- [Corbado docs: Passkey Login: Immediate Mode](https://docs.corbado.com/passkey-ui-flows/web/passkey-login/immediate-mode)
- [Authsignal: What is passkey immediate mediation?](https://www.authsignal.com/guides/what-is-passkey-immediate-mediation)

AIエージェントとボット対策

- [Cloudflare: The age of agents: cryptographically recognizing agent traffic](https://blog.cloudflare.com/signed-agents/)
- [Cloudflare Bots changelog](https://developers.cloudflare.com/bots/changelog/)
- [AWS: Reduce CAPTCHAs for AI agents with Web Bot Auth](https://aws.amazon.com/blogs/machine-learning/reduce-captchas-for-ai-agents-browsing-the-web-with-web-bot-auth-preview-in-amazon-bedrock-agentcore-browser/)
- [@IT: AIエージェント時代、CAPTCHAは消えるのか?](https://atmarkit.itmedia.co.jp/ait/articles/2606/26/news043.html)
- [GIGAZINE: AIボット検出ベンチマーク](https://gigazine.net/news/20261026-ai-bot-detection-benchmark)
- [ScrapingBee: Bots Block Bots](https://www.scrapingbee.com/blog/bots-blocking-bots-in-llm-driven-browsers/)

## 10. 執筆前に確認すること

- [ ] 手元のChromeで `getClientCapabilities()` の `immediateGet` が `true` になるか
- [ ] 出荷バージョン(147 / 148 / 149)をChromeリリースノートで確定
- [ ] Windows Helloに保存したパスキーでダイアログが出るか。Googleパスワードマネージャー保存との見た目の違い
- [ ] `password: true` 併用時、`@simplewebauthn/browser` を通さず素の `navigator.credentials.get()` で問題ないか
- [ ] Qiita・Zennに先行記事がないか(サイト内検索)
- [ ] `mediation` から `uiMode` に変わった経緯(PR #2291の議論を読む)
- [ ] blink-devスレッドの後半とTAGレビューの本文
