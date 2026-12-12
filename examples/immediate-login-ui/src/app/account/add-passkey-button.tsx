"use client";

import { KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addPasskey } from "@/lib/webauthn-client";

export function AddPasskeyButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    const result = await addPasskey();
    setPending(false);

    switch (result.status) {
      case "added":
        toast.success("パスキーを追加しました");
        router.refresh();
        return;
      case "error":
        toast.error(result.message);
        return;
      case "cancelled":
        return;
    }
  }

  return (
    <Button variant="outline" onClick={handleClick} disabled={pending} className="w-fit">
      <KeyRound />
      パスキーを追加
    </Button>
  );
}
