"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { useTheme } from "next-themes";
import { Search, LayoutDashboard, WandSparkles, CircleDollarSign, Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PillTrack } from "@/components/seo/motion";
import { authClient, signOutCurrentSession } from "@/lib/auth-client";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/ai-suite", label: "AI Suite", icon: WandSparkles },
  { href: "/pricing", label: "Pricing", icon: CircleDollarSign },
] as const;

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTheme(next);
      return;
    }
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    document.documentElement.style.setProperty("--vx", `${left + width / 2}px`);
    document.documentElement.style.setProperty("--vy", `${top + height / 2}px`);
    document.startViewTransition(() => flushSync(() => setTheme(next)));
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label="Toggle theme"
      className="rounded-full"
    >
      <Sun className="size-4 rotate-0 scale-100 transition-transform duration-500 ease-spring dark:-rotate-90 dark:scale-0" />
      <Moon className="absolute size-4 rotate-90 scale-0 transition-transform duration-500 ease-spring dark:rotate-0 dark:scale-100" />
    </Button>
  );
}

export function SiteHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const current = authClient.useSession();
  // The session can resolve before hydration; keep matching the server's "Loading…" until then.
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const session = hydrated ? current.data : null;
  const isPending = !hydrated || current.isPending;

  const nextTarget = useMemo(() => {
    if (!pathname || pathname === "/sign-in" || pathname === "/sign-up") return "/dashboard";
    return pathname;
  }, [pathname]);

  function isActive(href: string) {
    return pathname === href || pathname?.startsWith(href + "/");
  }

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
    <header className="sticky top-0 z-50 border-b bg-background/85 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="group flex items-center gap-2.5 rounded-lg">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-transform duration-500 ease-pop group-hover:-rotate-12">
            <Search className="size-4" />
          </div>
          <span className="text-lg font-bold tracking-tight text-foreground">My SEO</span>
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <PillTrack active={pathname}>
            {NAV_LINKS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                data-pill
                data-active={isActive(href)}
                aria-current={isActive(href) ? "page" : undefined}
                className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:text-primary"
              >
                <Icon className="size-4" />
                {label}
              </Link>
            ))}
          </PillTrack>
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session?.user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="hidden max-w-40 truncate text-sm text-muted-foreground lg:block">{session.user.email}</span>
              <Button variant="ghost" size="sm" className="rounded-full" asChild>
                <Link href="/settings/account">Settings</Link>
              </Button>
              <Button variant="outline" size="sm" className="rounded-full" onClick={signOut} disabled={isSigningOut}>
                {isSigningOut ? "Signing out…" : "Sign out"}
              </Button>
            </div>
          ) : isPending ? (
            <span className="hidden text-sm text-muted-foreground sm:inline">Loading…</span>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button variant="ghost" size="sm" className="rounded-full" asChild>
                <Link href={`/sign-in?next=${encodeURIComponent(nextTarget)}`}>Sign in</Link>
              </Button>
              <Button size="sm" className="rounded-full" asChild>
                <Link href={`/sign-up?next=${encodeURIComponent(nextTarget)}`}>Get started</Link>
              </Button>
            </div>
          )}

          <div className="md:hidden">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Open menu"><Menu className="size-5" /></Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2 text-left">
                    <div className="flex size-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                      <Search className="size-3.5" />
                    </div>
                    My SEO
                  </SheetTitle>
                </SheetHeader>
                <nav aria-label="Main" className="mt-2 flex flex-col gap-1 px-3">
                  {NAV_LINKS.map(({ href, label, icon: Icon }, i) => (
                    <Link key={href} href={href} onClick={() => setSheetOpen(false)} style={{ "--d": `${120 + i * 50}ms` } as React.CSSProperties} className={`m-rise flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${isActive(href) ? "bg-primary/12 text-primary" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
                      <Icon className="size-4" />{label}
                    </Link>
                  ))}
                </nav>
                <div className="mt-4 flex flex-col gap-2 border-t border-border px-4 pt-6">
                  {session?.user ? (
                    <>
                      <p className="truncate px-3 text-sm text-muted-foreground">{session.user.email}</p>
                      <Button variant="outline" className="w-full justify-start" asChild onClick={() => setSheetOpen(false)}><Link href="/settings/account">Settings</Link></Button>
                      <Button variant="outline" className="w-full justify-start" onClick={() => { signOut(); setSheetOpen(false); }} disabled={isSigningOut}>{isSigningOut ? "Signing out…" : "Sign out"}</Button>
                    </>
                  ) : (
                    <>
                      <Button variant="outline" className="w-full" asChild onClick={() => setSheetOpen(false)}><Link href={`/sign-in?next=${encodeURIComponent(nextTarget)}`}>Sign in</Link></Button>
                      <Button className="w-full" asChild onClick={() => setSheetOpen(false)}><Link href={`/sign-up?next=${encodeURIComponent(nextTarget)}`}>Get started</Link></Button>
                    </>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
