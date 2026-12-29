import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex h-11 items-center gap-2.5 rounded-md font-display text-xl tracking-tight", className)}>
      <svg viewBox="0 0 24 24" aria-hidden className="size-5 fill-primary">
        <path d="M2.5 21.5V12a9.5 9.5 0 0 1 19 0v9.5h-6V12a3.5 3.5 0 0 0-7 0v9.5z" />
      </svg>
      My SEO
    </Link>
  );
}
