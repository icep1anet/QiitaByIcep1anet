import type { Metadata } from "next";
import { CartView } from "./cart-view";

export const metadata: Metadata = { title: "カート" };

export default function CartPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">カート</h1>
      <CartView />
    </div>
  );
}
