"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendJson } from "@/lib/post-json";

/** Audits one known page and opens the new report. */
export function AuditButton({ url, label, small = false }: { url: string; label: string; small?: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function audit() {
    setPending(true);
    setError(null);
    try {
      const { scanId } = await sendJson<{ scanId: string }>("/api/scan", { url });
      // Stays busy until the report replaces it
      router.push(`/results/${scanId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The audit didn't finish. Try again.");
      setPending(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button variant="outline" size={small ? "sm" : undefined} onClick={audit} disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : <RefreshCw />}{pending ? "Checking" : label}
      </Button>
      {error ? <span role="alert" className="max-w-64 text-sm font-medium text-destructive">{error}</span> : null}
    </span>
  );
}
