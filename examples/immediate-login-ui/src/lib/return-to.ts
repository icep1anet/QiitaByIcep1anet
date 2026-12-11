/** ログイン後の戻り先。外部サイトへ飛ばされないよう、サイト内のパスだけ通す */
export function safeReturnTo(value: string | string[] | undefined | null): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  return value;
}
