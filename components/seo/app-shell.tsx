"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUser, CreditCard, FolderKanban, House, LayoutGrid, LogOut, Plus, Settings, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/seo/logo";
import { NewAudit } from "@/components/seo/new-audit";
import { ThemeToggle } from "@/components/seo/theme-toggle";
import { TOOL_GROUPS } from "@/components/seo/tool-nav";
import { useAccount } from "@/components/seo/use-account";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function SideLink({ href, icon: Icon, label, active }: { href: string; icon: LucideIcon; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn("flex h-10 items-center gap-3 rounded-md px-3 text-[15px] transition-colors", active ? "bg-primary/10 font-medium text-primary" : "hover:bg-foreground/5")}
    >
      <Icon className={cn("size-4 shrink-0", !active && "text-muted-foreground")} />
      {label}
    </Link>
  );
}

function Tab({ href, icon: Icon, label, active }: { href: string; icon: LucideIcon; label: string; active: boolean }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-primary" : "text-muted-foreground")}>
      <Icon className="size-5" />
      {label}
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const { user, pending, signOut, signingOut, signInHref, signUpHref } = useAccount();
  const inSettings = pathname.startsWith("/settings");
  const onTool = TOOL_GROUPS.some(({ tools }) => tools.some(({ slug }) => pathname === `/${slug}`));

  return (
    <div className="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <a href="#content" className="sr-only z-50 rounded-md bg-primary px-4 py-3 font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-3 focus:top-2">
        Skip to content
      </a>

      {/* Phone and tablet: a slim bar on top, tabs at the thumb */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b bg-background px-6 sm:px-12 lg:hidden">
        <Logo />
        <ThemeToggle />
      </header>

      <aside className="sticky top-0 hidden h-dvh flex-col border-r lg:flex">
        <div className="flex h-18 shrink-0 items-center justify-between pr-3 pl-6">
          <Logo />
          <ThemeToggle />
        </div>
        <div className="px-3 pb-4">
          <NewAudit key={pathname}><Button className="w-full"><Plus />New audit</Button></NewAudit>
        </div>
        <nav aria-label="App" className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 [scrollbar-width:thin]">
          <SideLink href="/dashboard" icon={House} label="Dashboard" active={pathname === "/dashboard"} />
          <SideLink href="/projects" icon={FolderKanban} label="Projects" active={pathname.startsWith("/projects")} />
          <SideLink href="/tools" icon={LayoutGrid} label="All tools" active={pathname === "/tools"} />
          {TOOL_GROUPS.map(({ title, tools }) => (
            <div key={title} className="mt-5">
              <p className="px-3 pb-1 text-[13px] font-medium text-muted-foreground">{title}</p>
              {tools.map(({ slug, label, icon }) => <SideLink key={slug} href={`/${slug}`} icon={icon} label={label} active={pathname === `/${slug}`} />)}
            </div>
          ))}
        </nav>
        <div className="shrink-0 border-t p-3">
          {user ? (
            <>
              <p className="truncate px-3 py-2 text-sm text-muted-foreground">{user.email}</p>
              <SideLink href="/settings/account" icon={Settings} label="Settings" active={inSettings} />
              <button type="button" onClick={signOut} disabled={signingOut} className="flex h-10 w-full cursor-pointer items-center gap-3 rounded-md px-3 text-[15px] transition-colors hover:bg-foreground/5 disabled:opacity-50">
                <LogOut className="size-4 text-muted-foreground" />
                {signingOut ? "Signing out" : "Sign out"}
              </button>
            </>
          ) : (
            <div className={cn("space-y-1 transition-opacity", pending && "invisible")}>
              <SideLink href="/pricing" icon={CreditCard} label="Pricing" active={false} />
              <div className="grid grid-cols-2 gap-2 pt-2">
                <Button asChild variant="outline" size="sm"><Link href={signInHref}>Sign in</Link></Button>
                <Button asChild variant="secondary" size="sm"><Link href={signUpHref}>Sign up</Link></Button>
              </div>
            </div>
          )}
        </div>
      </aside>

      <main id="content" className="min-w-0 px-6 pt-8 pb-[calc(7rem+env(safe-area-inset-bottom))] sm:px-12 sm:pt-12 lg:pb-20">
        <div className="mx-auto w-full max-w-5xl">{children}</div>
      </main>

      <nav aria-label="Tabs" className="fixed inset-x-0 bottom-0 z-30 border-t bg-background pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          <Tab href="/dashboard" icon={House} label="Home" active={pathname === "/dashboard"} />
          <Tab href="/tools" icon={LayoutGrid} label="Tools" active={pathname === "/tools" || onTool} />
          <NewAudit key={pathname}>
            <button type="button" className="flex h-16 cursor-pointer flex-col items-center justify-center gap-1 text-xs font-medium">
              <span className="grid h-7 w-12 place-items-center rounded-md bg-primary text-primary-foreground"><Plus className="size-5" /></span>
              Audit
            </button>
          </NewAudit>
          <Tab href="/projects" icon={FolderKanban} label="Projects" active={pathname.startsWith("/projects")} />
          {user ? (
            <Tab href="/settings/account" icon={CircleUser} label="Account" active={inSettings} />
          ) : (
            <Tab href={signInHref} icon={CircleUser} label="Sign in" active={false} />
          )}
        </div>
      </nav>
    </div>
  );
}
