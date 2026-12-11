import { ChevronLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { FavoriteButton } from "@/components/favorite-button";
import { ProductVisual } from "@/components/product-visual";
import { findProduct, formatPrice } from "@/lib/products";

export async function generateMetadata({
  params,
}: PageProps<"/products/[id]">): Promise<Metadata> {
  const product = findProduct((await params).id);
  return { title: product?.name ?? "商品が見つかりません" };
}

export default async function ProductPage({ params }: PageProps<"/products/[id]">) {
  const product = findProduct((await params).id);
  if (!product) notFound();

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/"
        className="flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="size-4" />
        商品一覧へ戻る
      </Link>
      <div className="grid gap-8 md:grid-cols-2">
        <ProductVisual product={product} className="aspect-square w-full" />
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">{product.category}</p>
          <h1 className="text-2xl font-semibold">{product.name}</h1>
          <p className="text-2xl font-semibold tabular-nums">
            {formatPrice(product.price)}
            <span className="ml-1 text-sm font-normal text-muted-foreground">税込</span>
          </p>
          <p className="leading-relaxed">{product.description}</p>
          <div className="mt-2 flex items-center gap-3">
            <AddToCartButton
              productId={product.id}
              productName={product.name}
              size="lg"
              className="flex-1"
            />
            <FavoriteButton productId={product.id} productName={product.name} />
          </div>
        </div>
      </div>
    </div>
  );
}
