import type { Metadata } from "next";
import { AuthPage } from "@/components/seo/auth-page";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return <AuthPage mode="forgot" title="Forgot your password?" lead="Enter your email and we'll send you a link to choose a new one." />;
}
