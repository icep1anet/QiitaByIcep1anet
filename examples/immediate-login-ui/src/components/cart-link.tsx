"use client";

import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { useCart } from "@/lib/cart";

export function CartLink() {
  const { count } = useCart();
  return (
    <Link
      href="/cart"
      className={buttonVariants({ variant: "ghost", className: "relative" })}
      aria-label={count > 0 ? `カート(${count}点)` : "カート"}
    >
      <ShoppingCart />
      <span className="hidden sm:inline">カート</span>
      {count > 0 && (
        <span
          aria-hidden
          className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums"
        >
          {count}
        </span>
      )}
    </Link>
  );
}
