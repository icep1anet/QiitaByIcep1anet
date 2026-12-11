"use client";

import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  offerToSavePassword,
  signInWithConditionalUi,
  signInWithModal,
  signInWithPassword,
  type SignInResult,
} from "@/lib/webauthn-client";

/**
 * 通常のログインページ。ここでは Immediate UI を使わない。
 *
 * このページに来るのは「この端末に認証情報がない人」か「別の端末のパスキーを
 * 使いたい人」なので、メールアドレスとパスワードのフォームに加えて、
 * QR コードやセキュリティキーも選べる通常のモーダルと、入力欄のオートフィル
 * (Conditional UI)を用意する。
 */
export function SignInForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const conditionalAbort = useRef<AbortController | null>(null);

  function handleResult(result: SignInResult, source: "form" | "passkey" | "autofill") {
    switch (result.status) {
      case "signed-in":
        toast.success("ログインしました");
        router.replace(returnTo);
        router.refresh();
        return;
      case "error":
        if (source === "form") setError(result.message);
        else toast.error(result.message);
        return;
      default:
        // not-allowed(キャンセル)/ unsupported / aborted は何もしない
        return;
    }
  }

  // ページを開いたら Conditional UI を待ち受ける
  useEffect(() => {
    const controller = new AbortController();
    conditionalAbort.current = controller;
    signInWithConditionalUi(controller.signal).then((result) => {
      if (!controller.signal.aborted) handleResult(result, "autofill");
    });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    const result = await signInWithPassword(email, password);
    if (result.status === "signed-in") {
      await offerToSavePassword(result.email, password);
    }
    setPending(false);
    handleResult(result, "form");
  }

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

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">ログイン</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="email">メールアドレス</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                // "webauthn" を付けると、オートフィルの候補にパスキーが出る
                autoComplete="username webauthn"
                aria-invalid={error ? true : undefined}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="password">パスワード</Label>
              <Input
                id="password"
                name="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "signin-error" : undefined}
                required
              />
            </div>
            {error && (
              <p id="signin-error" role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={pending}>
              ログイン
            </Button>
          </form>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            または
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button variant="outline" size="lg" onClick={handlePasskeyClick} disabled={pending}>
            <KeyRound />
            パスキーでログイン
          </Button>
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        はじめての方は
        <Link
          href={`/signup?returnTo=${encodeURIComponent(returnTo)}`}
          className="underline underline-offset-4"
        >
          会員登録
        </Link>
      </p>
    </div>
  );
}
