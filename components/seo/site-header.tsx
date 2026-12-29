"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import { NavigationMenu } from "radix-ui";
import { Logo } from "@/components/seo/logo";
import { ThemeToggle } from "@/components/seo/theme-toggle";
import { TOOL_GROUPS } from "@/components/seo/tool-nav";
import { useAccount } from "@/components/seo/use-account";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const word = "inline-flex h-11 cursor-pointer items-center gap-1 rounded-md px-3 text-[15px] font-medium whitespace-nowrap";

function ToolsMenu({ onNavigate }: { onNavigate?: () => void }) {
  return TOOL_GROUPS.map(({ title, tools }) => (
    <div key={title}>
      <p className="text-sm font-medium text-muted-foreground lg:px-3">{title}</p>
      <ul className="mt-1 max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-4">
        {tools.map(({ slug, label, note }) => (
          <li key={slug}>
            <Link href={`/${slug}`} onClick={onNavigate} className="flex min-h-11 flex-col justify-center rounded-md transition-colors hover:bg-foreground/5 lg:px-3 lg:py-2">
              <span className="font-medium">{label}</span>
              <span className="hidden text-sm text-muted-foreground lg:block">{note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ));
}

export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, pending, signOut, signingOut, signInHref, signUpHref } = useAccount();
  const close = () => setMenuOpen(false);
  const current = (href: string) => (pathname === href ? ("page" as const) : undefined);

  return (
    <header className="fixed inset-x-0 top-0 z-40 h-14 border-b bg-background sm:h-18">
      <a href="#content" className="sr-only z-50 rounded-md bg-primary px-4 py-3 font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:left-3 focus:top-2">
        Skip to content
      </a>
      <div className="wrap flex h-full items-center justify-between gap-4">
        <Logo />

        <NavigationMenu.Root delayDuration={150} aria-label="Main" className="hidden lg:block">
          <NavigationMenu.List className="flex">
            <NavigationMenu.Item>
              <NavigationMenu.Trigger className={word}><span className="draw">Tools</span></NavigationMenu.Trigger>
              <NavigationMenu.Content className="fixed inset-x-0 top-18 border-b bg-background data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1.5 data-[state=open]:duration-200">
                <div className="wrap grid grid-cols-4 gap-6 py-8"><ToolsMenu /></div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
            {[["/ai-suite", "AI search"], ["/pricing", "Pricing"], ...(user ? [["/dashboard", "Dashboard"]] : [])].map(([href, label]) => (
              <NavigationMenu.Item key={href}>
                <NavigationMenu.Link asChild>
                  <Link href={href} aria-current={current(href)} className={word}><span className="draw">{label}</span></Link>
                </NavigationMenu.Link>
              </NavigationMenu.Item>
            ))}
          </NavigationMenu.List>
        </NavigationMenu.Root>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          {user || pending ? null : <Link href={signInHref} className={`${word} hidden lg:inline-flex`}><span className="draw">Sign in</span></Link>}
          <Button asChild className="ml-2 hidden sm:inline-flex"><Link href="/#audit">Audit a page</Link></Button>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menu" className="-mr-3 lg:hidden"><Menu className="size-5" /></Button>
            </SheetTrigger>
            <SheetContent side="right" aria-describedby={undefined} className="w-full gap-0 overflow-y-auto border-0 px-6 pb-8 sm:max-w-none sm:px-12 lg:hidden">
              <SheetTitle className="flex h-14 shrink-0 items-center font-display text-xl font-normal sm:h-18">Menu</SheetTitle>
              <nav aria-label="Menu" className="space-y-6 py-4">
                <ul className="divide-y border-y text-xl">
                  {[["/pricing", "Pricing"], ["/tools", "All tools"], ["/dashboard", "Dashboard"]].map(([href, label]) => (
                    <li key={href}><Link href={href} onClick={close} aria-current={current(href)} className="flex h-14 items-center font-display">{label}</Link></li>
                  ))}
                </ul>
                <ToolsMenu onNavigate={close} />
              </nav>
              <div className="mt-auto grid gap-3 pt-6">
                <Button asChild size="lg"><Link href="/#audit" onClick={close}>Audit a page</Link></Button>
                {user ? (
                  <Button variant="outline" size="lg" disabled={signingOut} onClick={() => { close(); signOut(); }}>Sign out</Button>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <Button asChild variant="outline" size="lg"><Link href={signInHref} onClick={close}>Sign in</Link></Button>
                    <Button asChild variant="outline" size="lg"><Link href={signUpHref} onClick={close}>Create account</Link></Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
