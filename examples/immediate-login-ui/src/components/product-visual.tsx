import {
  Backpack,
  BookOpen,
  Coffee,
  Headphones,
  Keyboard,
  Lamp,
  Shirt,
  Watch,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Product } from "@/lib/products";

const icons: Record<Product["icon"], LucideIcon> = {
  coffee: Coffee,
  headphones: Headphones,
  backpack: Backpack,
  watch: Watch,
  lamp: Lamp,
  book: BookOpen,
  shirt: Shirt,
  keyboard: Keyboard,
};

/** 商品画像の代わり。モックなので写真は使わない */
export function ProductVisual({
  product,
  className,
}: {
  product: Product;
  className?: string;
}) {
  const Icon = icons[product.icon];
  return (
    <div
      aria-hidden
      className={cn("flex items-center justify-center rounded-lg", product.tone, className)}
    >
      <Icon className="size-1/3" strokeWidth={1.25} />
    </div>
  );
}
