import { redirect } from "next/navigation";
import { VaultArt } from "@/components/seo/art";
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
  if (session) redirect(nextPath);

  return (
    <div className="grid items-center gap-16 py-14 sm:py-20 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md">
        <div className="m-rise">
          <h1 className="text-4xl font-bold">Welcome back</h1>
          <p className="mt-3 text-muted-foreground">Sign in to your SEO platform account</p>
        </div>
        <AuthForm mode="sign-in" nextPath={nextPath} />
      </div>
      <div className="hidden rounded-3xl border bg-muted/60 p-10 lg:block">
        <VaultArt className="mx-auto max-h-[26rem] w-full" />
      </div>
    </div>
  );
}
