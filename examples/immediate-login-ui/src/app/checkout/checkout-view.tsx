"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { clearCart, useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/products";

/** 配送先と支払い方法は固定のダミー。注文も決済も実際には行わない */
export function CheckoutView({ email }: { email: string }) {
  const { lines, total } = useCart();
  const router = useRouter();

  function handleOrder() {
    clearCart();
    router.push("/checkout/complete");
  }

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border p-6">
        <p>カートに商品が入っていません。</p>
        <Link href="/" className={buttonVariants({ variant: "outline" })}>
          商品を見る
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_18rem]">
      <div className="flex flex-col gap-4">
        <section className="rounded-xl border p-4">
          <h2 className="font-semibold">お届け先</h2>
          <p className="mt-2 text-sm leading-relaxed">
            {email} 様
            <br />
            〒100-0000 東京都千代田区サンプル町1-2-3
          </p>
        </section>
        <section className="rounded-xl border p-4">
          <h2 className="font-semibold">お支払い方法</h2>
          <p className="mt-2 text-sm">代金引換</p>
        </section>
        <section className="rounded-xl border p-4">
          <h2 className="font-semibold">ご注文内容</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {lines.map(({ product, quantity }) => (
              <li key={product.id} className="flex justify-between gap-4">
                <span>
                  {product.name} × {quantity}
                </span>
                <span className="tabular-nums">{formatPrice(product.price * quantity)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="flex h-fit flex-col gap-4 rounded-xl border p-4">
        <div className="flex justify-between text-base font-semibold">
          <span>合計</span>
          <span className="tabular-nums">{formatPrice(total)}</span>
        </div>
        <Button size="lg" onClick={handleOrder}>
          注文を確定する
        </Button>
        <Link href="/cart" className="text-center text-sm underline underline-offset-4">
          カートに戻る
        </Link>
      </aside>
    </div>
  );
}
