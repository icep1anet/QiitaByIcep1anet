import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "ご注文ありがとうございます" };

export default function CheckoutCompletePage() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center">
      <CircleCheck className="size-12 text-emerald-600" aria-hidden />
      <h1 className="text-2xl font-semibold">ご注文ありがとうございます</h1>
      <Link href="/" className={buttonVariants()}>
        買い物を続ける
      </Link>
    </div>
  );
}
