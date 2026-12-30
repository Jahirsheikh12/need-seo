"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Download, LoaderCircle, Share2, Sparkles } from "lucide-react";
import { AuditButton } from "@/components/seo/audit-button";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const FORMATS = [["md", "Markdown"], ["json", "JSON"]] as const;

async function post(path: string, body: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const payload = (await response.json().catch(() => ({}))) as { error?: string; url?: string; downloadUrl?: string };
  if (!response.ok) throw new Error(payload.error ?? "That didn't work. Try again.");
  return payload;
}

export function ReportActions({ scanId, url }: { scanId: string; url: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<"share" | "export" | null>(null);
  const [shared, setShared] = useState<{ url: string; copied: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "share" | "export", task: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await task();
    } catch (cause) {
      setError(cause instanceof TypeError ? "We couldn't reach the server. Try again." : cause instanceof Error ? cause.message : "That didn't work. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const share = () => run("share", async () => {
    const { url } = await post("/api/reports/share", { scanId });
    if (!url) throw new Error("No link came back. Try again.");
    const full = `${window.location.origin}${url}`;
    // Some browsers refuse the clipboard after a request; the link is still shown to copy by hand.
    const copied = await navigator.clipboard.writeText(full).then(() => true, () => false);
    setShared({ url: full, copied });
  });

  const download = (format: string) => run("export", async () => {
    const { downloadUrl } = await post("/api/exports/create", { scanId, format });
    if (!downloadUrl) throw new Error("The file wasn't ready. Try again.");
    // Served as an attachment, so the page stays put and no pop-up blocker is involved.
    window.location.assign(downloadUrl);
  });

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => router.push(`/ai-suite?scanId=${scanId}`)}><Sparkles />Write the fixes with AI</Button>
        <AuditButton url={url} label="Check again" />
        <Button variant="outline" onClick={share} disabled={busy !== null}>{busy === "share" ? <LoaderCircle className="animate-spin" /> : <Share2 />}Share</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={busy !== null}>{busy === "export" ? <LoaderCircle className="animate-spin" /> : <Download />}Download<ChevronDown /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-44">
            <DropdownMenuItem asChild className="min-h-11 text-base"><a href={`/print/${scanId}`} target="_blank">PDF</a></DropdownMenuItem>
            {FORMATS.map(([format, label]) => <DropdownMenuItem key={format} className="min-h-11 text-base" onSelect={() => download(format)}>{label}</DropdownMenuItem>)}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {shared ? (
        <p role="status" className="mt-4 rounded-lg bg-muted px-4 py-3 break-all">
          {shared.copied ? "Link copied. Anyone with it can read this report: " : "Anyone with this link can read the report: "}
          <a href={shared.url} className="mt-1 block font-medium text-primary underline underline-offset-4">{shared.url}</a>
        </p>
      ) : null}
      {error ? <p role="alert" className="mt-4 font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
