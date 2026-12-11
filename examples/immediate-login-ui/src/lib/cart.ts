"use client";

import { createLocalStore } from "./local-store";
import { findProduct, type Product } from "./products";

/** 商品ID → 数量。ログインしていなくてもカートには入れられる */
type Cart = Record<string, number>;

const EMPTY: Cart = {};
const store = createLocalStore<Cart>("immediate-login-ui:cart", EMPTY);

export type CartLine = { product: Product; quantity: number };

export function useCart() {
  const cart = store.useStore();
  const lines: CartLine[] = Object.entries(cart).flatMap(([id, quantity]) => {
    const product = findProduct(id);
    return product && quantity > 0 ? [{ product, quantity }] : [];
  });
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  return { lines, count, total };
}

export function addToCart(id: string) {
  store.set((cart) => ({ ...cart, [id]: Math.min((cart[id] ?? 0) + 1, 99) }));
}

export function setQuantity(id: string, quantity: number) {
  store.set((cart) => {
    const next = { ...cart };
    if (quantity <= 0) delete next[id];
    else next[id] = Math.min(quantity, 99);
    return next;
  });
}

export function clearCart() {
  store.set(() => EMPTY);
}
