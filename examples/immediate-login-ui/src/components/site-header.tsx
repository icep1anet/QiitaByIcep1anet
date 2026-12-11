import { Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { CartLink } from "@/components/cart-link";
import { QuickSignInButton } from "@/components/quick-sign-in-button";
import type { SessionUser } from "@/components/session-provider";
import { SignOutButton } from "@/components/sign-out-button";
import { buttonVariants } from "@/components/ui/button";

export function SiteHeader({ user }: { user: SessionUser | null }) {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <Store className="size-5" />
          Dopa Store
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="アカウントとカート">
          <CartLink />
          {user ? (
            <>
              <Link href="/account" className={buttonVariants({ variant: "ghost" })}>
                <Image
                  src="/avatar.png"
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 rounded-full"
                />
                <span className="hidden sm:inline">マイページ</span>
              </Link>
              <SignOutButton />
            </>
          ) : (
            <QuickSignInButton />
          )}
        </nav>
      </div>
    </header>
  );
}
