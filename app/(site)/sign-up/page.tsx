import type { Metadata } from "next";
import { AuthPage } from "@/components/seo/auth-page";

export const metadata: Metadata = { title: "Create account" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <AuthPage mode="sign-up" next={next} title="Create your account" lead="Free, with three audits a month saved to your dashboard." />;
}
