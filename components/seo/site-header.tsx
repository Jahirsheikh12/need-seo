"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Search, LayoutDashboard, WandSparkles, CircleDollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authClient, signOutCurrentSession } from "@/lib/auth-client";

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { data: session, isPending } = authClient.useSession();

  const nextTarget = useMemo(() => {
    if (!pathname || pathname === "/sign-in" || pathname === "/sign-up") {
      return "/dashboard";
    }
    return pathname;
  }, [pathname]);

  async function signOut() {
    setIsSigningOut(true);
    try {
      await signOutCurrentSession();
      router.refresh();
      router.push("/");
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <header className="border-b border-white/20 bg-white/75 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3">
          <div className="rounded-xl bg-gradient-to-br from-cyan-500 via-sky-500 to-blue-600 p-2 text-white shadow-lg shadow-cyan-300/30">
            <Search className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="text-sm font-semibold uppercase tracking-[0.15em] text-slate-500">SEO Platform</p>
            <p className="text-lg font-semibold text-slate-900">My SEO Engine</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" asChild>
            <Link href="/dashboard" className="gap-2">
              <LayoutDashboard className="size-4" />
              Dashboard
            </Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/ai-suite" className="gap-2">
              <WandSparkles className="size-4" />
              AI Suite
            </Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/pricing" className="gap-2">
              <CircleDollarSign className="size-4" />
              Pricing
            </Link>
          </Button>
        </nav>

        <div className="flex items-center gap-2">
          {session?.user ? (
            <>
              <p className="max-w-44 truncate text-sm text-slate-600">{session.user.email}</p>
              <Button variant="outline" asChild>
                <Link href="/settings/account">Settings</Link>
              </Button>
              <Button variant="default" onClick={signOut} disabled={isSigningOut}>
                {isSigningOut ? "Signing out..." : "Sign out"}
              </Button>
            </>
          ) : isPending ? (
            <span className="text-sm text-slate-500">Checking session...</span>
          ) : (
            <>
              <Button variant="outline" asChild>
                <Link href={`/sign-in?next=${encodeURIComponent(nextTarget)}`}>Sign in</Link>
              </Button>
              <Button asChild>
                <Link href={`/sign-up?next=${encodeURIComponent(nextTarget)}`}>Create account</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
