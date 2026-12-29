import type { Metadata } from "next";
import { AuthPage } from "@/components/seo/auth-page";

export const metadata: Metadata = { title: "New password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) {
    return <AuthPage mode="forgot" title="This link has expired" lead="Reset links work once, for one hour. Enter your email to get a new one." />;
  }
  return <AuthPage mode="reset" token={token} title="Choose a new password" lead="You'll be signed out on your other devices." />;
}
