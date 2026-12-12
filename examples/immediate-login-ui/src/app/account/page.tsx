import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser, supabaseServer } from "@/lib/supabase/server";
import { AddPasskeyButton } from "./add-passkey-button";
import { DeletePasskeyButton } from "./delete-passkey-button";

export const metadata: Metadata = { title: "マイページ" };

const dateFormat = new Intl.DateTimeFormat("ja-JP", { dateStyle: "medium", timeZone: "Asia/Tokyo" });

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/signin?returnTo=%2Faccount");
  }

  // パスキーは Supabase Auth が持っている。ログイン中の会員の分だけ返る。
  const supabase = await supabaseServer();
  const { data } = await supabase.auth.passkey.list();
  const passkeys = data ?? [];

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">マイページ</h1>

      <section className="rounded-xl border p-4">
        <h2 className="font-semibold">メールアドレス</h2>
        <p className="mt-2 text-sm">{user.email}</p>
      </section>

      <section className="flex flex-col gap-4 rounded-xl border p-4">
        <h2 className="font-semibold">パスキー</h2>
        {passkeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">登録されていません。</p>
        ) : (
          <ul className="flex flex-col divide-y text-sm">
            {passkeys.map((passkey, index) => (
              <li key={passkey.id} className="flex items-center justify-between gap-4 py-2">
                <span>{passkey.friendly_name || `パスキー ${index + 1}`}</span>
                <span className="flex items-center gap-2">
                  <span className="text-muted-foreground tabular-nums">
                    {dateFormat.format(new Date(passkey.created_at))} 登録
                  </span>
                  <DeletePasskeyButton
                    passkeyId={passkey.id}
                    label={passkey.friendly_name || `パスキー ${index + 1}`}
                  />
                </span>
              </li>
            ))}
          </ul>
        )}
        <AddPasskeyButton />
      </section>
    </div>
  );
}
