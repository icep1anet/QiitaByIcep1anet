import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { CheckoutView } from "./checkout-view";

export const metadata: Metadata = { title: "購入手続き" };

export default async function CheckoutPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/signin?returnTo=%2Fcheckout");
  }
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">購入手続き</h1>
      <CheckoutView email={user.email} />
    </div>
  );
}
