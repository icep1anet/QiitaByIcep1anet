"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useRequireSignIn } from "@/lib/use-require-sign-in";

/**
 * ヘッダーの「ログイン」。ログインページへ移動する直前に Immediate UI を1回だけ試す。
 *
 * - パスキーがある端末: その場でダイアログが出て、ページを離れずにログインできる
 * - パスキーがない端末 / 未対応ブラウザ: 何も表示されず、通常のログインページへ進む
 */
export function QuickSignInButton() {
  const requireSignIn = useRequireSignIn();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    await requireSignIn();
    setPending(false);
  }

  return (
    <Button onClick={handleClick} disabled={pending}>
      ログイン
    </Button>
  );
}
