"use client";

import { createLocalStore } from "./local-store";

/** メールアドレス → お気に入りの商品ID。お気に入りは会員だけの機能 */
type Favorites = Record<string, string[]>;

const EMPTY: Favorites = {};
const NONE: string[] = [];
const store = createLocalStore<Favorites>("immediate-login-ui:favorites", EMPTY);

export function useFavorites(email: string | null): string[] {
  const all = store.useStore();
  return email ? (all[email] ?? NONE) : NONE;
}

export function toggleFavorite(email: string, productId: string): boolean {
  let added = false;
  store.set((all) => {
    const current = all[email] ?? [];
    added = !current.includes(productId);
    const next = added ? [...current, productId] : current.filter((id) => id !== productId);
    return { ...all, [email]: next };
  });
  return added;
}
