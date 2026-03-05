import { redirect } from "next/navigation";
import { AuthForm } from "@/components/seo/auth-form";
import { getAuthSessionOnServer } from "@/lib/auth-session";

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.next && params.next.startsWith("/") ? params.next : "/dashboard";
  const session = await getAuthSessionOnServer();

  if (session) {
    redirect(nextPath);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-slate-900">Welcome back</h1>
      <AuthForm mode="sign-in" nextPath={nextPath} />
    </div>
  );
}
