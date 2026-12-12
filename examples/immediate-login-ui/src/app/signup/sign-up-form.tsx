"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isValidPassword, normalizeEmail, PASSWORD_MIN_LENGTH } from "@/lib/validation";
import { offerToSavePassword, signUpWithPassword } from "@/lib/webauthn-client";

type FieldErrors = { email?: string; password?: string; form?: string };

export function SignUpForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const next: FieldErrors = {};
    if (!normalizeEmail(email)) next.email = "メールアドレスの形式が正しくありません。";
    if (!isValidPassword(password)) {
      next.password = `パスワードは${PASSWORD_MIN_LENGTH}文字以上で入力してください。`;
    }
    setErrors(next);
    if (next.email || next.password) return;

    setPending(true);
    const result = await signUpWithPassword(email, password);
    if (result.status === "signed-up") {
      await offerToSavePassword(result.email, password);
    }
    setPending(false);

    if (result.status === "error") {
      setErrors({ [result.field ?? "form"]: result.message });
      return;
    }
    toast.success("会員登録が完了しました");
    router.replace(returnTo);
    router.refresh();
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-4 py-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">会員登録</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-email">メールアドレス</Label>
              <Input
                id="new-email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="username"
                aria-invalid={errors.email ? true : undefined}
                aria-describedby={errors.email ? "new-email-error" : undefined}
                required
              />
              {errors.email && (
                <p id="new-email-error" role="alert" className="text-sm text-destructive">
                  {errors.email}
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-password">パスワード</Label>
              <Input
                id="new-password"
                name="password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? "new-password-error" : "new-password-hint"}
                required
              />
              {errors.password ? (
                <p id="new-password-error" role="alert" className="text-sm text-destructive">
                  {errors.password}
                </p>
              ) : (
                <p id="new-password-hint" className="text-xs text-muted-foreground">
                  {PASSWORD_MIN_LENGTH}文字以上
                </p>
              )}
            </div>
            {errors.form && (
              <p role="alert" className="text-sm text-destructive">
                {errors.form}
              </p>
            )}
            <Button type="submit" size="lg" disabled={pending}>
              登録する
            </Button>
          </form>
        </CardContent>
      </Card>

      <p className="text-center text-sm text-muted-foreground">
        登録済みの方は
        <Link
          href={`/signin?returnTo=${encodeURIComponent(returnTo)}`}
          className="underline underline-offset-4"
        >
          ログイン
        </Link>
      </p>
    </div>
  );
}
