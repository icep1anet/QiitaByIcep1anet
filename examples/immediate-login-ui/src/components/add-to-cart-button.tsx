"use client";

import { ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addToCart } from "@/lib/cart";

/** カートに入れるだけならログインは求めない */
export function AddToCartButton({
  productId,
  productName,
  size = "default",
  className,
}: {
  productId: string;
  productName: string;
  size?: "default" | "lg";
  className?: string;
}) {
  return (
    <Button
      size={size}
      className={className}
      onClick={() => {
        addToCart(productId);
        toast.success(`${productName}をカートに入れました`);
      }}
    >
      <ShoppingCart />
      カートに入れる
    </Button>
  );
}
