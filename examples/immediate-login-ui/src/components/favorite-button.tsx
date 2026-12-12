"use client";

import { Heart } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSessionUser } from "@/components/session-provider";
import { Button } from "@/components/ui/button";
import { toggleFavorite, useFavorites } from "@/lib/favorites";
import { useRequireSignIn } from "@/lib/use-require-sign-in";
import { cn } from "@/lib/utils";

/**
 * お気に入りは会員だけの機能。未ログインで押すと Immediate UI を試し、
 * ログインできたらそのままお気に入りに追加する(ページは移動しない)。
 */
export function FavoriteButton({
  productId,
  productName,
  className,
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const user = useSessionUser();
  const favorites = useFavorites(user?.email ?? null);
  const requireSignIn = useRequireSignIn();
  const [pending, setPending] = useState(false);
  const active = favorites.includes(productId);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    const email = await requireSignIn();
    setPending(false);
    if (!email) return;

    const added = toggleFavorite(email, productId);
    toast(added ? "お気に入りに追加しました" : "お気に入りから外しました");
  }

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={handleClick}
      disabled={pending}
      aria-pressed={active}
      aria-label={active ? `${productName}をお気に入りから外す` : `${productName}をお気に入りに追加`}
      className={cn("rounded-full", className)}
    >
      <Heart className={cn(active && "fill-rose-500 text-rose-500")} />
    </Button>
  );
}
