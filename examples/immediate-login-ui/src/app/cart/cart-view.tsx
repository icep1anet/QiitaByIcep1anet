"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProductVisual } from "@/components/product-visual";
import { Button, buttonVariants } from "@/components/ui/button";
import { setQuantity, useCart } from "@/lib/cart";
import { formatPrice } from "@/lib/products";
import { useRequireSignIn } from "@/lib/use-require-sign-in";

export function CartView() {
  const { lines, count, total } = useCart();
  const router = useRouter();
  const requireSignIn = useRequireSignIn();
  const [pending, setPending] = useState(false);

  /**
   * 購入手続きには会員ログインが必要。ログインページへ送る前に Immediate UI を試し、
   * 成功したらログインページを経由せずに購入手続きへ進む。
   */
  async function handleCheckout() {
    if (pending) return;
    setPending(true);
    const email = await requireSignIn({ returnTo: "/checkout" });
    setPending(false);
    if (email) router.push("/checkout");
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
      <ul className="flex flex-col divide-y rounded-xl border">
        {lines.map(({ product, quantity }) => (
          <li key={product.id} className="flex items-center gap-4 p-4">
            <ProductVisual product={product} className="size-16 shrink-0" />
            <div className="min-w-0 flex-1">
              <Link href={`/products/${product.id}`} className="font-medium hover:underline">
                {product.name}
              </Link>
              <p className="text-sm text-muted-foreground tabular-nums">
                {formatPrice(product.price)}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`${product.name}を1つ減らす`}
                onClick={() => setQuantity(product.id, quantity - 1)}
              >
                <Minus />
              </Button>
              <span className="w-8 text-center tabular-nums" aria-label={`数量 ${quantity}`}>
                {quantity}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={`${product.name}を1つ増やす`}
                onClick={() => setQuantity(product.id, quantity + 1)}
              >
                <Plus />
              </Button>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`${product.name}をカートから削除`}
              onClick={() => setQuantity(product.id, 0)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>

      <aside className="flex h-fit flex-col gap-4 rounded-xl border p-4">
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">点数</dt>
            <dd className="tabular-nums">{count}点</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">送料</dt>
            <dd>無料</dd>
          </div>
          <div className="flex justify-between border-t pt-2 text-base font-semibold">
            <dt>合計</dt>
            <dd className="tabular-nums">{formatPrice(total)}</dd>
          </div>
        </dl>
        <Button size="lg" onClick={handleCheckout} disabled={pending}>
          購入手続きへ
        </Button>
      </aside>
    </div>
  );
}
