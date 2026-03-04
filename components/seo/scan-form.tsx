"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ScanForm() {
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
        headers: {
          "content-type": "application/json",
        },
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

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com"
          required
          className="h-12 border-white/40 bg-white/90 text-base"
        />
        <Button type="submit" className="h-12 min-w-32 bg-slate-900 text-white hover:bg-slate-800" disabled={pending}>
          {pending ? <LoaderCircle className="size-4 animate-spin" /> : <Search className="size-4" />}
          Scan
        </Button>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <p className="text-xs text-slate-600">Free plan includes 3 scans/month. Upgrade for unlimited scans and AI insights.</p>
    </form>
  );
}
