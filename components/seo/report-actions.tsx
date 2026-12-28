"use client";

import { useMemo, useState } from "react";
import { Check, Download, Link2, LoaderCircle, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

const Spin = () => <LoaderCircle className="animate-spin" />;

export function ReportActions({ scanId }: { scanId: string }) {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [pendingShare, setPendingShare] = useState(false);
  const [pendingExport, setPendingExport] = useState<"md" | "json" | "pdf" | null>(null);
  const [pendingAi, setPendingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aiSuiteLink = useMemo(() => `/ai-suite?scanId=${scanId}`, [scanId]);

  async function createShare() {
    setPendingShare(true); setError(null);
    try {
      const r = await fetch("/api/reports/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scanId }) });
      const p = (await r.json().catch(() => ({}))) as { error?: string; url?: string };
      if (!r.ok) { setError(p.error ?? "Failed to create share link"); return; }
      if (p.url) { const full = `${window.location.origin}${p.url}`; setShareUrl(full); await navigator.clipboard.writeText(full); }
    } catch (err) { setError(err instanceof Error ? err.message : "Share creation failed"); }
    finally { setPendingShare(false); }
  }

  async function exportReport(format: "md" | "json" | "pdf") {
    setPendingExport(format); setError(null);
    try {
      const r = await fetch("/api/exports/create", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scanId, format }) });
      const p = (await r.json().catch(() => ({}))) as { error?: string; downloadUrl?: string };
      if (!r.ok || !p.downloadUrl) { setError(p.error ?? "Failed to prepare export"); return; }
      window.open(p.downloadUrl, "_blank");
    } catch (err) { setError(err instanceof Error ? err.message : "Export failed"); }
    finally { setPendingExport(null); }
  }

  async function preGenerateAi() {
    setPendingAi(true); setError(null);
    try { await fetch("/api/ai-suite", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scanId }) }); window.location.assign(aiSuiteLink); }
    catch (err) { setError(err instanceof Error ? err.message : "AI generation failed"); }
    finally { setPendingAi(false); }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={createShare} disabled={pendingShare}>{pendingShare ? <Spin /> : shareUrl ? <Check className="m-pop text-primary" /> : <Link2 />}{pendingShare ? "Creating…" : "Share report"}</Button>
        <Button variant="outline" onClick={() => exportReport("md")} disabled={pendingExport !== null}>{pendingExport === "md" ? <Spin /> : <Download />}{pendingExport === "md" ? "Preparing…" : "Markdown"}</Button>
        <Button variant="outline" onClick={() => exportReport("json")} disabled={pendingExport !== null}>{pendingExport === "json" ? <Spin /> : <Download />}{pendingExport === "json" ? "Preparing…" : "JSON"}</Button>
        <Button variant="outline" onClick={() => exportReport("pdf")} disabled={pendingExport !== null}>{pendingExport === "pdf" ? <Spin /> : <Download />}{pendingExport === "pdf" ? "Preparing…" : "PDF"}</Button>
        <Button onClick={preGenerateAi} disabled={pendingAi}>{pendingAi ? <Spin /> : <WandSparkles />}{pendingAi ? "Running AI…" : "Open AI Suite"}</Button>
      </div>
      {shareUrl ? <p role="status" className="m-rise break-all text-sm text-muted-foreground">Share link copied: <a href={shareUrl} className="font-medium text-primary underline-offset-4 hover:underline">{shareUrl}</a></p> : null}
      {error ? <p role="alert" className="m-rise text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
