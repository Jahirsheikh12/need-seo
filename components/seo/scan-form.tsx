"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = { onUrlChange?: (url: string) => void; onPendingChange?: (pending: boolean) => void };

export function ScanForm({ onUrlChange, onPendingChange }: Props) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [pending, setPendingState] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setPending(next: boolean) {
    setPendingState(next);
    onPendingChange?.(next);
  }

  // Failures re-enable the form. On success it stays busy until the report page replaces it.
  function fail(message: string) {
    setError(message);
    setPending(false);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const payload = (await response.json().catch(() => ({}))) as { scanId?: string; error?: string };
      if (!response.ok) {
        fail(payload.error ?? "Scan failed");
        return;
      }
      if (!payload.scanId) {
        fail("Scan completed but no scan id was returned");
        return;
      }
      router.push(`/results/${payload.scanId}`);
    } catch (err) {
      fail(err instanceof Error ? err.message : "Something went wrong");
    }
  }

  return (
    <form onSubmit={onSubmit}>
      <div className="flex flex-col gap-2 rounded-2xl border bg-card p-2 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.15)] transition-[border-color,box-shadow] duration-300 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15 sm:flex-row">
        <Input
          inputMode="url"
          autoComplete="url"
          value={url}
          onChange={(event) => {
            setUrl(event.target.value);
            onUrlChange?.(event.target.value);
          }}
          placeholder="https://example.com"
          aria-label="Page URL"
          aria-describedby="scan-note"
          required
          readOnly={pending}
          className="h-12 border-0 bg-transparent px-3 text-base shadow-none focus-visible:ring-0 md:text-base dark:bg-transparent"
        />
        <Button type="submit" size="lg" className="h-12 min-w-36" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : <Search />}
          {pending ? "Auditing…" : "Audit now"}
        </Button>
      </div>
      {error ? <p role="alert" className="m-rise mt-3 text-sm font-medium text-destructive">{error}</p> : null}
      <p id="scan-note" className="mt-3 text-sm text-muted-foreground">
        Free plan includes 3 scans/month. Upgrade for unlimited scans and AI insights.
      </p>
    </form>
  );
}
