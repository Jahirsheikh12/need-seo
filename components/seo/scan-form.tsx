"use client";

import { type FormEvent, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isWebAddress } from "@/components/seo/tool-specs";
import { cn } from "@/lib/utils";

export function ScanForm({ defaultUrl = "", className, note }: { defaultUrl?: string; className?: string; note?: string }) {
  const router = useRouter();
  const id = useId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Failures re-enable the form. On success it stays busy until the report page replaces it.
  function fail(message: string) {
    setError(message);
    setPending(false);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Read from the input, not state: people type before React is ready.
    const input = event.currentTarget.querySelector("input");
    const url = input?.value ?? "";
    if (!isWebAddress(url)) {
      setError("Enter a page address, such as yoursite.com/about.");
      input?.focus();
      return;
    }
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const payload = (await response.json().catch(() => ({}))) as { scanId?: string; error?: string };
      if (!response.ok || !payload.scanId) {
        fail(payload.error ?? "The audit didn't finish. Try again.");
        return;
      }
      router.push(`/results/${payload.scanId}`);
    } catch {
      fail("We couldn't reach the server. Check your connection and try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className={className}>
      <label htmlFor={id} className="mb-2 block text-left text-[15px] font-medium">Page address</label>
      <div className={cn("relative flex flex-col gap-2 overflow-hidden rounded-lg border border-input bg-background p-1.5 transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25 sm:flex-row", error && "border-destructive")}>
        <input
          id={id}
          type="text"
          inputMode="url"
          autoComplete="url"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={defaultUrl}
          placeholder="yoursite.com/page"
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-note`}
          readOnly={pending}
          className="h-12 min-w-0 bg-transparent px-3 text-base sm:flex-1 outline-none placeholder:text-muted-foreground"
        />
        <Button type="submit" size="lg" disabled={pending} className="disabled:opacity-80">
          {pending ? "Checking the page" : "Audit a page"}
          {pending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
        </Button>
      </div>
      <p id={`${id}-note`} role={error ? "alert" : undefined} className={cn("mt-3 text-sm", error ? "font-medium text-destructive" : "text-muted-foreground", !error && !note && !pending && "hidden")}>
        {error ?? (pending ? "This can take up to 20 seconds on a slow site." : note)}
      </p>
    </form>
  );
}
