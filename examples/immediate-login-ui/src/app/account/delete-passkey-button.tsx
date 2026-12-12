"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deletePasskey } from "@/lib/webauthn-client";

export function DeletePasskeyButton({ passkeyId, label }: { passkeyId: string; label: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    if (!window.confirm(`${label}を削除しますか?`)) return;
    setPending(true);
    const result = await deletePasskey(passkeyId);
    setPending(false);

    if (result.status === "error") {
      toast.error(result.message);
      return;
    }
    toast.success("パスキーを削除しました");
    router.refresh();
  }

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={handleClick}
      disabled={pending}
      aria-label={`${label}を削除`}
    >
      <Trash2 />
    </Button>
  );
}
