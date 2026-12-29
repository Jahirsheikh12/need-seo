import type { Metadata } from "next";
import { AuthPage } from "@/components/seo/auth-page";

export const metadata: Metadata = { title: "Sign in" };

type Props = { searchParams: Promise<{ next?: string; reset?: string; error?: string }> };

export default async function SignInPage({ searchParams }: Props) {
  const { next, reset, error } = await searchParams;
  const notice = reset
    ? "Your password is changed. Sign in with the new one."
    : error
      ? "That didn't work. Sign in with your email and password, or try again."
      : undefined;
  return <AuthPage mode="sign-in" next={next} notice={notice} title="Welcome back" lead="Your audits and settings are where you left them." />;
}
