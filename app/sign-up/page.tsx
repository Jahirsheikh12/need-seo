import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { AuthForm } from "@/components/seo/auth-form";
import { getAuthSessionOnServer } from "@/lib/auth-session";

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const nextPath = params.next && params.next.startsWith("/") ? params.next : "/dashboard";
  const session = await getAuthSessionOnServer();
  if (session) redirect(nextPath);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center py-12 pt-8">
      <div className="mb-8 flex size-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-lg shadow-emerald-500/25">
        <Search className="size-6" />
      </div>
      <h1 className="mb-2 text-3xl font-bold tracking-tight text-foreground">Create your account</h1>
      <p className="mb-8 text-muted-foreground">Get started with free SEO auditing</p>
      <AuthForm mode="sign-up" nextPath={nextPath} />
    </div>
  );
}
