import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeReturnTo } from "@/lib/return-to";
import { getSessionUser } from "@/lib/supabase/server";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "会員登録" };

export default async function SignUpPage({ searchParams }: PageProps<"/signup">) {
  const returnTo = safeReturnTo((await searchParams).returnTo);
  if (await getSessionUser()) {
    redirect(returnTo);
  }
  return <SignUpForm returnTo={returnTo} />;
}
