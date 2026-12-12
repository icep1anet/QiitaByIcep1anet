"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/webauthn-client";

export function SignOutButton() {
  const router = useRouter();

  async function handleClick() {
    await signOut();
    router.refresh();
  }

  return (
    <Button variant="outline" onClick={handleClick}>
      ログアウト
    </Button>
  );
}
