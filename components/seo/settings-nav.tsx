"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [["/settings/account", "Account"], ["/settings/billing", "Plan and usage"], ["/settings/ai", "AI model"], ["/settings/brand", "Your brand"]] as const;

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="mt-6 mb-10 flex gap-6 overflow-x-auto overflow-y-hidden border-b">
      {LINKS.map(([href, label]) => {
        const active = pathname === href;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={cn("-mb-px flex h-12 items-center border-b-2 font-medium whitespace-nowrap transition-colors", active ? "border-primary" : "border-transparent text-muted-foreground hover:text-foreground")}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
