"use client";

import { useMemo, useState } from "react";
import { Download, Link2, WandSparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ReportActions({ scanId }: { scanId: string }) {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [pendingShare, setPendingShare] = useState(false);
  const [pendingExport, setPendingExport] = useState<"md" | "json" | "pdf" | null>(null);
  const [pendingAi, setPendingAi] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const aiSuiteLink = useMemo(() => `/ai-suite?scanId=${scanId}`, [scanId]);

  async function createShare() {
    setPendingShare(true);
    setError(null);
    try {
      const response = await fetch("/api/reports/share", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scanId }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; url?: string };
      if (!response.ok) {
        setError(payload.error ?? "Failed to create share link");
        return;
      }
      if (payload.url) {
        const full = `${window.location.origin}${payload.url}`;
        setShareUrl(full);
        await navigator.clipboard.writeText(full);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Share creation failed");
    } finally {
      setPendingShare(false);
    }
  }

  async function exportReport(format: "md" | "json" | "pdf") {
    setPendingExport(format);
    setError(null);
    try {
      const response = await fetch("/api/exports/create", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scanId, format }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; downloadUrl?: string };
      if (!response.ok || !payload.downloadUrl) {
        setError(payload.error ?? "Failed to prepare export");
        return;
      }
      window.open(payload.downloadUrl, "_blank");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setPendingExport(null);
    }
  }

  async function preGenerateAi() {
    setPendingAi(true);
    setError(null);
    try {
      await fetch("/api/ai-suite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ scanId }),
      });
      window.location.assign(aiSuiteLink);
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setPendingAi(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={createShare} disabled={pendingShare}>
          <Link2 className="size-4" />
          {pendingShare ? "Creating link..." : "Share report"}
        </Button>
        <Button variant="outline" onClick={() => exportReport("md")} disabled={pendingExport !== null}>
          <Download className="size-4" />
          {pendingExport === "md" ? "Preparing..." : "Export Markdown"}
        </Button>
        <Button variant="outline" onClick={() => exportReport("json")} disabled={pendingExport !== null}>
          <Download className="size-4" />
          {pendingExport === "json" ? "Preparing..." : "Export JSON"}
        </Button>
        <Button variant="outline" onClick={() => exportReport("pdf")} disabled={pendingExport !== null}>
          <Download className="size-4" />
          {pendingExport === "pdf" ? "Preparing..." : "Export PDF"}
        </Button>
        <Button onClick={preGenerateAi} disabled={pendingAi}>
          <WandSparkles className="size-4" />
          {pendingAi ? "Running AI..." : "Open AI Suite"}
        </Button>
      </div>
      {shareUrl ? <p className="text-xs text-slate-600">Share link copied: {shareUrl}</p> : null}
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
