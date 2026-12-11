import Link from "next/link";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { FavoriteButton } from "@/components/favorite-button";
import { ProductVisual } from "@/components/product-visual";
import { formatPrice, type Product } from "@/lib/products";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="group relative flex flex-col gap-3 rounded-xl border bg-card p-3">
      <div className="relative">
        <Link href={`/products/${product.id}`} tabIndex={-1} aria-hidden>
          <ProductVisual product={product} className="aspect-square w-full" />
        </Link>
        <FavoriteButton
          productId={product.id}
          productName={product.name}
          className="absolute top-2 right-2 bg-background"
        />
      </div>
      <div className="flex flex-1 flex-col gap-1">
        <p className="text-xs text-muted-foreground">{product.category}</p>
        <h2 className="text-sm font-medium">
          <Link href={`/products/${product.id}`} className="hover:underline">
            {product.name}
          </Link>
        </h2>
        <p className="font-semibold tabular-nums">{formatPrice(product.price)}</p>
      </div>
      <AddToCartButton productId={product.id} productName={product.name} className="w-full" />
    </article>
  );
}
