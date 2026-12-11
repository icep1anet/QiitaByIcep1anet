import { createBrowserClient } from "@supabase/ssr";

/**
 * ブラウザ用の Supabase クライアント。セッションは Cookie に保存されるので、
 * サーバー(lib/supabase/server.ts)からも同じログイン状態が読める。
 */
export function supabaseBrowser() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}
