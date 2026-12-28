"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PillTrack } from "@/components/seo/motion";

const LINKS = [["/settings/account", "Account"], ["/settings/billing", "Billing"]] as const;

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings" className="mb-10">
      <PillTrack active={pathname} className="w-fit rounded-full border bg-card px-1">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} data-pill data-active={pathname === href} aria-current={pathname === href ? "page" : undefined} className="inline-flex h-11 items-center rounded-full px-5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[active=true]:text-primary">
            {label}
          </Link>
        ))}
      </PillTrack>
    </nav>
  );
}
