"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ScanForm({ variant = "light" }: { variant?: "light" | "dark" }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setError(payload.error ?? "Scan failed");
        return;
      }
      if (!payload.scanId) {
        setError("Scan completed but no scan id was returned");
        return;
      }
      router.push(`/results/${payload.scanId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }

  const isDark = variant === "dark";

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          required
          className={`h-12 text-base ${
            isDark
              ? "border-white/15 bg-white/10 text-white placeholder:text-slate-500 focus:border-emerald-500/50"
              : ""
          }`}
        />
        <Button type="submit" size="lg" className="h-12 min-w-32 gap-2" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
          Audit now
        </Button>
      </div>
      {error ? (
        <p className={`text-sm ${isDark ? "text-red-400" : "text-destructive"}`}>{error}</p>
      ) : null}
      <p className={`text-xs ${isDark ? "text-slate-500" : "text-muted-foreground"}`}>
        Free plan includes 3 scans/month. Upgrade for unlimited scans and AI insights.
      </p>
    </form>
  );
}
