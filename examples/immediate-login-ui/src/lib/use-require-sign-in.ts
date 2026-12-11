"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { toast } from "sonner";
import { useSessionUser } from "@/components/session-provider";
import { signInWithImmediateUi } from "./webauthn-client";

/**
 * ログインが必要な操作の直前に呼ぶ。
 *
 * - ログイン済み: すぐメールアドレスを返す
 * - 未ログイン: Immediate UI を試す。成功したらページを離れずにメールアドレスを返す
 * - 認証情報がない / 未対応ブラウザ: ログインページへ移動して null を返す
 *
 * 必ずクリックなどのユーザー操作の中から呼ぶこと。
 */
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
