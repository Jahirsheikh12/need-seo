import type { Metadata } from "next";
import { AuthPage } from "@/components/seo/auth-page";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthPage mode="sign-in" next={next} title="Welcome back" lead="Your audits and settings are where you left them." />;
}
