/**
 * ブラウザ側の認証処理。
 *
 * 会員・パスワード・パスキーの管理は Supabase Auth に任せる。パスキーの登録と、
 * ログインページでのパスキーログインは supabase-js の1行の API をそのまま使う。
 *
 * Immediate UI だけは navigator.credentials.get() を自分で呼ぶ。signInWithPasskey() に
 * 渡せるのは mediation と signal だけで、uiMode と password を渡せないため、
 * 2段階の API(auth.passkey.startAuthentication / verifyAuthentication)を使う。
 */
import { supabaseBrowser } from "@/lib/supabase/client";

/** verify* が受け取る、JSON にした認証情報 */
type CredentialJSON = Parameters<
	ReturnType<typeof supabaseBrowser>["auth"]["passkey"]["verifyAuthentication"]
>[0]["credential"];

function messageFor(error: { code?: string }, fallback: string): string {
	switch (error.code) {
		case "invalid_credentials":
			return "メールアドレスかパスワードが違います。";
		case "user_already_exists":
		case "email_exists":
			return "このメールアドレスは登録済みです。";
		case "weak_password":
			return "パスワードが短すぎます。";
		case "webauthn_challenge_expired":
		case "webauthn_challenge_not_found":
			return "有効期限が切れました。もう一度お試しください。";
		case "webauthn_verification_failed":
			return "パスキーを検証できませんでした。";
		case "webauthn_credential_exists":
			return "このパスキーはすでに登録されています。";
		default:
			return fallback;
	}
}

/** lib.dom.d.ts にまだない定義を補う */
type ImmediateCredentialRequestOptions = CredentialRequestOptions & {
	uiMode?: "immediate";
	/** 保存済みパスワードも候補に入れる */
	password?: boolean;
};

/** Credential Management API のパスワード認証情報(Chromium 系のみ) */
type PasswordCredentialLike = Credential & {
	type: "password";
	password: string;
};

type PasswordCredentialConstructor = new (data: {
	id: string;
	password: string;
}) => Credential;

function isPasswordCredential(
	credential: Credential | null,
): credential is PasswordCredentialLike {
	return credential?.type === "password";
}

export type SignInResult =
	| { status: "signed-in"; email: string }
	/** ブラウザが Immediate UI に対応していない */
	| { status: "unsupported" }
	/** この端末に認証情報がない、またはユーザーがダイアログを閉じた。両者は区別できない */
	| { status: "not-allowed" }
	/** Conditional UI が別の呼び出しのために中断された */
	| { status: "aborted" }
	| { status: "error"; message: string };

/**
 * Immediate UI が使えるか。ブラウザ名やバージョンでは判定しない。
 * 未対応ブラウザは uiMode を無視して QR コード入りの通常モーダルを出してしまうので、
 * 呼ぶ前に必ずこれを確認する。
 */
export async function isImmediateUiSupported(): Promise<boolean> {
	if (
		typeof window === "undefined" ||
		!window.PublicKeyCredential ||
		!PublicKeyCredential.getClientCapabilities
	) {
		return false;
	}
	try {
		const capabilities =
			(await PublicKeyCredential.getClientCapabilities()) as Record<
				string,
				boolean
			>;
		return capabilities.immediateGet === true;
	} catch {
		return false;
	}
}

export async function isConditionalUiSupported(): Promise<boolean> {
	if (
		typeof window === "undefined" ||
		!window.PublicKeyCredential ||
		!PublicKeyCredential.isConditionalMediationAvailable
	) {
		return false;
	}
	return PublicKeyCredential.isConditionalMediationAvailable();
}

/**
 * Immediate UI 用に、パスキーログインのチャレンジを Supabase Auth から受け取る。
 * 返ってくるオプションに allowCredentials は入っていない(Immediate UI の条件)。
 */
async function startPasskeyLogin(): Promise<{
	challengeId: string;
	publicKey: PublicKeyCredentialRequestOptions;
}> {
	const { data, error } =
		await supabaseBrowser().auth.passkey.startAuthentication();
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

/** 署名を Supabase Auth に検証してもらう。成功するとセッションが Cookie に保存される */
async function verifyPasskeyLogin(
	challengeId: string,
	credential: PublicKeyCredential,
): Promise<SignInResult> {
	const { data, error } =
		await supabaseBrowser().auth.passkey.verifyAuthentication({
			challengeId,
			credential: credential.toJSON() as CredentialJSON,
		});
	if (error || !data?.user) {
		return {
			status: "error",
			message: error
				? messageFor(error, "ログインに失敗しました。")
				: "ログインに失敗しました。",
		};
	}
	return { status: "signed-in", email: data.user.email ?? "" };
}

function toResult(error: unknown): SignInResult {
	if (error instanceof DOMException && error.name === "NotAllowedError") {
		return { status: "not-allowed" };
	}
	if (error instanceof DOMException && error.name === "AbortError") {
		return { status: "aborted" };
	}
	return {
		status: "error",
		message:
			error instanceof Error ? error.message : "ログインに失敗しました。",
	};
}

/**
 * Immediate UI でログインする。必ずクリックなどのユーザー操作の中から呼ぶ。
 *
 * - この端末にパスキーか保存済みパスワードがあれば、ブラウザがアカウント選択ダイアログを出す
 * - どちらもなければ何も表示されず、すぐ "not-allowed" が返る
 *
 * "unsupported" と "not-allowed" のときは、呼び出し側で通常のログイン画面へ流す。
 */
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

/**
 * supabase-js が返したエラーを SignInResult に直す。
 * ブラウザの NotAllowedError は WebAuthnError に包まれ、cause に元のエラーが入っている。
 */
function fromSupabaseError(error: { code?: string; name?: string; cause?: unknown }): SignInResult {
	if (error.code === "ERROR_CEREMONY_ABORTED") {
		return { status: "aborted" };
	}
	const cause = error.cause;
	if (
		error.name === "NotAllowedError" ||
		(cause instanceof DOMException && cause.name === "NotAllowedError")
	) {
		return { status: "not-allowed" };
	}
	return { status: "error", message: messageFor(error, "ログインに失敗しました。") };
}

/**
 * 通常のモーダルでログインする。QR コード(別の端末のパスキー)や
 * セキュリティキーも選べる。ログインページのボタン用。
 */
export async function signInWithModal(): Promise<SignInResult> {
	const { data, error } = await supabaseBrowser().auth.signInWithPasskey();
	if (error || !data?.user) {
		return error ? fromSupabaseError(error) : { status: "not-allowed" };
	}
	return { status: "signed-in", email: data.user.email ?? "" };
}

/**
 * Conditional UI(入力欄のオートフィルにパスキーを出す)を開始する。
 * ユーザーが候補を選ぶまで解決しない。別の get() を呼ぶ前に signal で中断すること。
 */
export async function signInWithConditionalUi(signal: AbortSignal): Promise<SignInResult> {
	if (!(await isConditionalUiSupported())) {
		return { status: "unsupported" };
	}
	const { data, error } = await supabaseBrowser().auth.signInWithPasskey({
		options: { mediation: "conditional", signal },
	});
	if (error || !data?.user) {
		return error ? fromSupabaseError(error) : { status: "not-allowed" };
	}
	return { status: "signed-in", email: data.user.email ?? "" };
}

/** メールアドレスとパスワードでログインする */
export async function signInWithPassword(
	email: string,
	password: string,
): Promise<SignInResult> {
	const { data, error } = await supabaseBrowser().auth.signInWithPassword({
		email,
		password,
	});
	if (error || !data.user) {
		return {
			status: "error",
			message: error
				? messageFor(error, "ログインに失敗しました。")
				: "ログインに失敗しました。",
		};
	}
	return { status: "signed-in", email: data.user.email ?? email };
}

export type SignUpResult =
	| { status: "signed-up"; email: string }
	| { status: "error"; message: string; field?: "email" | "password" };

/** メールアドレスとパスワードで会員登録し、そのままログイン状態にする */
export async function signUpWithPassword(
	email: string,
	password: string,
): Promise<SignUpResult> {
	const { data, error } = await supabaseBrowser().auth.signUp({
		email,
		password,
	});
	if (error) {
		const field =
			error.code === "weak_password"
				? "password"
				: error.code === "user_already_exists" || error.code === "email_exists"
					? "email"
					: undefined;
		return {
			status: "error",
			message: messageFor(error, "登録に失敗しました。"),
			field,
		};
	}
	if (!data.session || !data.user) {
		// メールアドレスの確認が有効だとセッションが返らない。このサンプルは確認なしの設定で動かす。
		return { status: "error", message: "登録に失敗しました。" };
	}
	return { status: "signed-up", email: data.user.email ?? email };
}

export async function signOut(): Promise<void> {
	await supabaseBrowser().auth.signOut();
}

/**
 * ログインや会員登録に成功したパスワードを、ブラウザのパスワードマネージャーに
 * 保存するよう促す。保存されると、次回から Immediate UI の候補に出る。
 */
export async function offerToSavePassword(
	email: string,
	password: string,
): Promise<void> {
	const PasswordCredential = (
		window as unknown as { PasswordCredential?: PasswordCredentialConstructor }
	).PasswordCredential;
	if (!PasswordCredential) return;
	try {
		await navigator.credentials.store(
			new PasswordCredential({ id: email, password }),
		);
	} catch {
		// 保存を断られても、ログイン自体は成功している
	}
}

export type AddPasskeyResult =
	| { status: "added" }
	| { status: "cancelled" }
	| { status: "error"; message: string };

/** ログイン中の会員にパスキーを追加する */
export async function addPasskey(): Promise<AddPasskeyResult> {
	// オプションの取得、navigator.credentials.create()、検証までを supabase-js が行う。
	// メールアドレスなしで使えるパスキー(residentKey: "required")になる。
	const { error } = await supabaseBrowser().auth.registerPasskey();
	if (!error) {
		return { status: "added" };
	}
	const result = fromSupabaseError(error);
	if (result.status !== "error") {
		// ユーザーがダイアログを閉じた
		return { status: "cancelled" };
	}
	if (error.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
		return { status: "error", message: "この端末のパスキーはすでに登録されています。" };
	}
	return { status: "error", message: messageFor(error, "パスキーを作成できませんでした。") };
}

export type DeletePasskeyResult = { status: "deleted" } | { status: "error"; message: string };

/**
 * ログイン中の会員のパスキーを Supabase Auth から削除する。
 * 消えるのはサーバー側の登録だけで、パスワードマネージャーに保存された鍵は残る。
 */
export async function deletePasskey(passkeyId: string): Promise<DeletePasskeyResult> {
	const { error } = await supabaseBrowser().auth.passkey.delete({ passkeyId });
	if (error) {
		return { status: "error", message: messageFor(error, "パスキーを削除できませんでした。") };
	}
	return { status: "deleted" };
}
