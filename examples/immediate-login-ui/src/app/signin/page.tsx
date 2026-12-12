import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeReturnTo } from "@/lib/return-to";
import { getSessionUser } from "@/lib/supabase/server";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "ログイン" };

export default async function SignInPage({ searchParams }: PageProps<"/signin">) {
  const returnTo = safeReturnTo((await searchParams).returnTo);
  if (await getSessionUser()) {
    redirect(returnTo);
  }
  return <SignInForm returnTo={returnTo} />;
}
