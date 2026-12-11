// Supabase Auth の疎通確認。ソフトウェアでパスキー(ES256)を模擬し、
// 会員登録 → パスワードログイン → パスキー追加 → パスキーログイン までを通す。
// ブラウザと同じ supabase-js の2段階 API(auth.passkey.start* / verify*)を使う。
// 使い方: ローカルの Supabase を起動した状態で `pnpm smoke`
import { createHash, generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const ORIGIN = process.env.ORIGIN ?? "http://localhost:3000";
const RP_ID = process.env.RP_ID ?? "localhost";
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(".env.local に NEXT_PUBLIC_SUPABASE_URL と NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY が必要です。");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const sha256 = (data) => createHash("sha256").update(data).digest();

function check(label, ok, detail = "") {
  console.log(`${ok ? "OK  " : "FAIL"} ${label}${detail ? " : " + detail : ""}`);
  if (!ok) process.exitCode = 1;
}

// この用途に必要な型だけの CBOR エンコーダ(整数・バイト列・文字列・Map)
function cborHead(major, n) {
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n < 256) return Buffer.from([(major << 5) | 24, n]);
  const buf = Buffer.alloc(3);
  buf[0] = (major << 5) | 25;
  buf.writeUInt16BE(n, 1);
  return buf;
}
function cbor(value) {
  if (typeof value === "number") {
    return value >= 0 ? cborHead(0, value) : cborHead(1, -1 - value);
  }
  if (Buffer.isBuffer(value)) return Buffer.concat([cborHead(2, value.length), value]);
  if (typeof value === "string") {
    const text = Buffer.from(value, "utf8");
    return Buffer.concat([cborHead(3, text.length), text]);
  }
  if (value instanceof Map) {
    const parts = [cborHead(5, value.size)];
    for (const [k, v] of value) parts.push(cbor(k), cbor(v));
    return Buffer.concat(parts);
  }
  throw new Error("unsupported CBOR value");
}

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = publicKey.export({ format: "jwk" });
const credentialId = randomBytes(32);
const coseKey = new Map([
  [1, 2],
  [3, -7],
  [-1, 1],
  [-2, Buffer.from(jwk.x, "base64url")],
  [-3, Buffer.from(jwk.y, "base64url")],
]);

function authData({ flags, counter, attested }) {
  const counterBuf = Buffer.alloc(4);
  counterBuf.writeUInt32BE(counter);
  const parts = [sha256(RP_ID), Buffer.from([flags]), counterBuf];
  if (attested) {
    const len = Buffer.alloc(2);
    len.writeUInt16BE(credentialId.length);
    parts.push(Buffer.alloc(16), len, credentialId, cbor(coseKey));
  }
  return Buffer.concat(parts);
}
const clientData = (type, challenge) =>
  Buffer.from(JSON.stringify({ type, challenge, origin: ORIGIN, crossOrigin: false }));

const email = `smoke-${randomBytes(4).toString("hex")}@example.com`;
const password = randomBytes(12).toString("base64url");

// 会員登録(メールアドレス + パスワード)
const weak = await supabase.auth.signUp({ email, password: "short" });
check("短いパスワードは拒否", weak.error?.code === "weak_password", weak.error?.code ?? "エラーなし");
const signup = await supabase.auth.signUp({ email, password });
check("会員登録(そのままログイン状態)", signup.data.session?.user.email === email,
  signup.error?.message ?? "");

await supabase.auth.signOut();
const anon = await supabase.auth.passkey.startRegistration();
check("未ログインではパスキーを追加できない", !!anon.error, anon.error?.message ?? "エラーなし");
const wrong = await supabase.auth.signInWithPassword({ email, password: password + "x" });
check("違うパスワードは拒否", wrong.error?.code === "invalid_credentials", wrong.error?.code ?? "");
const pw = await supabase.auth.signInWithPassword({ email, password });
check("パスワードでログイン", pw.data.user?.email === email, pw.error?.message ?? "");

// パスキーの追加(ログイン中)
const reg = await supabase.auth.passkey.startRegistration();
check("パスキー追加のオプション", !!reg.data?.options?.challenge, reg.error?.message ?? "");
const regOptions = reg.data.options;
console.log("     登録オプション:", JSON.stringify({
  rp: regOptions.rp,
  authenticatorSelection: regOptions.authenticatorSelection,
  attestation: regOptions.attestation,
  excludeCredentials: regOptions.excludeCredentials,
}));
const attestationObject = cbor(
  new Map([
    ["fmt", "none"],
    ["attStmt", new Map()],
    // UP | UV | AT
    ["authData", authData({ flags: 0x45, counter: 0, attested: true })],
  ]),
);
const regVerify = await supabase.auth.passkey.verifyRegistration({
  challengeId: reg.data.challenge_id,
  credential: {
    id: b64u(credentialId),
    rawId: b64u(credentialId),
    type: "public-key",
    clientExtensionResults: {},
    response: {
      clientDataJSON: b64u(clientData("webauthn.create", regOptions.challenge)),
      attestationObject: b64u(attestationObject),
      transports: ["internal"],
    },
  },
});
check("パスキー追加の検証", !!regVerify.data?.id, regVerify.error?.message ?? "");

const list = await supabase.auth.passkey.list();
check("パスキーの一覧に1件ある", list.data?.length === 1, list.error?.message ?? "");

await supabase.auth.signOut();

// パスキーでログイン
function assertion(challenge, counter) {
  const data = authData({ flags: 0x05, counter });
  const cdj = clientData("webauthn.get", challenge);
  const signature = sign("sha256", Buffer.concat([data, sha256(cdj)]), privateKey);
  return {
    id: b64u(credentialId),
    rawId: b64u(credentialId),
    type: "public-key",
    clientExtensionResults: {},
    response: {
      clientDataJSON: b64u(cdj),
      authenticatorData: b64u(data),
      signature: b64u(signature),
      userHandle: regOptions.user.id,
    },
  };
}

const start = await supabase.auth.passkey.startAuthentication();
const loginOptions = start.data?.options;
check("ログインオプションに allowCredentials がない",
  !!loginOptions && !loginOptions.allowCredentials?.length, start.error?.message ?? "");
console.log("     ログインオプション:", JSON.stringify({ ...loginOptions, challenge: "(省略)" }));
const login = await supabase.auth.passkey.verifyAuthentication({
  challengeId: start.data.challenge_id,
  credential: assertion(loginOptions.challenge, 1),
});
check("パスキーでログイン", login.data?.user?.email === email, login.error?.message ?? "");

const replay = await supabase.auth.passkey.verifyAuthentication({
  challengeId: start.data.challenge_id,
  credential: assertion(loginOptions.challenge, 2),
});
check("同じチャレンジの再利用は拒否", !!replay.error,
  `${replay.error?.status ?? ""} ${replay.error?.code ?? "エラーなし"}`);

const second = await supabase.auth.passkey.startAuthentication();
const tampered = assertion(second.data.options.challenge, 3);
tampered.response.signature = b64u(randomBytes(70));
const bad = await supabase.auth.passkey.verifyAuthentication({
  challengeId: second.data.challenge_id,
  credential: tampered,
});
check("不正な署名は拒否", !!bad.error, `${bad.error?.status ?? ""} ${bad.error?.code ?? "エラーなし"}`);

const third = await supabase.auth.passkey.startAuthentication();
const unknown = assertion(third.data.options.challenge, 4);
unknown.id = unknown.rawId = b64u(randomBytes(32));
const notFound = await supabase.auth.passkey.verifyAuthentication({
  challengeId: third.data.challenge_id,
  credential: unknown,
});
check("未登録のパスキーは拒否",
  !!notFound.error,
  `${notFound.error?.status ?? ""} ${notFound.error?.code ?? "エラーなし"}`);

// パスキーの削除(マイページの削除ボタンと同じ API)
await supabase.auth.signInWithPassword({ email, password });
const removed = await supabase.auth.passkey.delete({ passkeyId: regVerify.data.id });
const after = await supabase.auth.passkey.list();
check("パスキーを削除できる", !removed.error && after.data?.length === 0, removed.error?.message ?? "");

const fourth = await supabase.auth.passkey.startAuthentication();
const gone = await supabase.auth.passkey.verifyAuthentication({
  challengeId: fourth.data.challenge_id,
  credential: assertion(fourth.data.options.challenge, 5),
});
check("削除したパスキーではログインできない", !!gone.error,
  `${gone.error?.status ?? ""} ${gone.error?.code ?? "エラーなし"}`);

console.log(`\n作成したテストユーザー: ${email}`);
