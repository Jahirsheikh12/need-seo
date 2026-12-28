"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Download, FlaskConical, LoaderCircle, Play } from "lucide-react";
import type { ToolSlug } from "@/lib/tools";
import { ToolArt } from "@/components/seo/art";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type JsonValue = Record<string, unknown> | Array<unknown> | string | number | null;
function pretty(value: JsonValue): string { return typeof value === "string" ? value : JSON.stringify(value, null, 2); }
function lineList(text: string): string[] { return text.split(/\n+/).map((v) => v.trim()).filter(Boolean); }

type ToolUiProfile = { primaryPlaceholder: string; secondaryPlaceholder?: string; helperText: string; secondaryVisible: boolean; primaryRows?: number; outputExtension: "txt"|"json"|"xml"|"md"; outputMime: string; examplePrimary?: string; exampleSecondary?: string; };
const DEFAULT_PROFILE: ToolUiProfile = { primaryPlaceholder: "Primary input", secondaryPlaceholder: "Secondary input (optional)", helperText: "Use this utility to generate or analyze SEO artifacts.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8" };
const PROFILE_BY_TOOL: Partial<Record<ToolSlug, ToolUiProfile>> = { bulk: { primaryPlaceholder: "https://example.com\nhttps://example.com/blog\nhttps://example.com/pricing", helperText: "Add one URL per line. Plan limits are applied automatically.", secondaryVisible: false, primaryRows: 10, outputExtension: "json", outputMime: "application/json;charset=utf-8", examplePrimary: "https://example.com\nhttps://example.com/about\nhttps://example.com/pricing" }, compare: { primaryPlaceholder: "https://example.com\nhttps://competitor.com", helperText: "Add 2-5 URLs, one per line, and run side-by-side comparison.", secondaryVisible: false, primaryRows: 8, outputExtension: "json", outputMime: "application/json;charset=utf-8", examplePrimary: "https://example.com\nhttps://www.wikipedia.org" }, schema: { primaryPlaceholder: "Product Name", secondaryPlaceholder: "type=product,url=https://example.com/product/sku,price=49,currency=USD", helperText: "Secondary supports `key=value` (or JSON). Types: website/article/product/faq.", secondaryVisible: true, outputExtension: "json", outputMime: "application/ld+json;charset=utf-8", examplePrimary: "My SEO Toolkit", exampleSecondary: "type=product,url=https://example.com/tools,price=29,currency=USD,brand=My SEO" }, serp: { primaryPlaceholder: "SEO title for your page", secondaryPlaceholder: "url=https://example.com/blog/seo-guide,description=Compelling snippet.", helperText: "Secondary supports `url=` and `description=` to compute truncation warnings.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "Technical SEO Checklist for 2026", exampleSecondary: "url=https://example.com/seo-checklist,description=Step-by-step technical SEO checklist." }, vitals: { primaryPlaceholder: "https://example.com", helperText: "Enter a full URL for PSI-based vitals snapshot.", secondaryVisible: false, outputExtension: "json", outputMime: "application/json;charset=utf-8", examplePrimary: "https://example.com" }, "robots-txt": { primaryPlaceholder: "https://example.com", secondaryPlaceholder: "bot=*,allow=/,disallow=/admin/|/internal/,crawl-delay=2", helperText: "Secondary supports `bot`, `allow`, `disallow` (pipe-delimited), and `crawl-delay`.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "https://example.com", exampleSecondary: "bot=Googlebot,allow=/,disallow=/staging/|/private/,crawl-delay=1" }, "open-graph": { primaryPlaceholder: "Open Graph title", secondaryPlaceholder: "description=OG description,url=https://example.com/page,image=https://example.com/og.png", helperText: "Secondary supports `description`, `url`, `image`, and `type`.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "My SEO Platform - Technical Audits", exampleSecondary: "description=Run automated audits,url=https://example.com,image=https://example.com/og-home.png" }, "meta-tags": { primaryPlaceholder: "Page title", secondaryPlaceholder: "description=Meta description,canonical=https://example.com/page,robots=index,follow", helperText: "Secondary supports `description`, `canonical/url`, and `robots`.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "SEO Audit Platform", exampleSecondary: "description=Production-grade SEO auditing,canonical=https://example.com,robots=index,follow" }, hreflang: { primaryPlaceholder: "en,/en\nen-us,/us\nx-default,/", secondaryPlaceholder: "url=https://example.com", helperText: "Primary supports `locale,path` per line. Secondary may contain base `url=`.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "en,/en\nen-us,/us\nfr,/fr\nx-default,/", exampleSecondary: "url=https://example.com" }, "keyword-density": { primaryPlaceholder: "Paste your content text here...", secondaryPlaceholder: "keyword=seo,phrases=technical seo|site audit", helperText: "Secondary supports `keyword=` and optional `phrases=` (pipe-separated).", secondaryVisible: true, primaryRows: 10, outputExtension: "json", outputMime: "application/json;charset=utf-8", examplePrimary: "SEO strategy helps teams improve technical SEO and content SEO across key landing pages.", exampleSecondary: "keyword=seo,phrases=technical seo|content seo" }, redirects: { primaryPlaceholder: "/old,/new,301\n/blog-old,/blog-new,302", secondaryPlaceholder: "format=nginx", helperText: "Primary line format: `from,to,status`. Secondary `format=` supports nginx/apache/netlify/vercel/csv.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "/old-page,/new-page,301\n/docs-v1,/docs,302", exampleSecondary: "format=netlify" }, "sitemap-generator": { primaryPlaceholder: "https://example.com/|2026-03-05|daily|0.8", helperText: "Per line: `url|lastmod|changefreq|priority` (metadata optional).", secondaryVisible: false, primaryRows: 10, outputExtension: "xml", outputMime: "application/xml;charset=utf-8", examplePrimary: "https://example.com/|2026-03-05|daily|1.0\nhttps://example.com/blog|2026-03-01|weekly|0.8" }, "disavow-generator": { primaryPlaceholder: "spamdomain.com\nhttps://badsite.example/path", helperText: "Add one domain or URL per line.", secondaryVisible: false, primaryRows: 10, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "spamdomain.com\nhttps://toxic.example/bad-page" }, "word-counter": { primaryPlaceholder: "Paste content to analyze readability, word count, and reading time.", helperText: "Returns words, chars, reading time, speaking time, and readability score.", secondaryVisible: false, primaryRows: 10, outputExtension: "json", outputMime: "application/json;charset=utf-8", examplePrimary: "Search visibility improves when content is clear, structured, and written for user intent." }, "utm-builder": { primaryPlaceholder: "https://example.com/landing-page", secondaryPlaceholder: "source=newsletter,medium=email,campaign=spring-launch,content=cta-a", helperText: "Secondary supports source/medium/campaign/term/content.", secondaryVisible: true, outputExtension: "txt", outputMime: "text/plain;charset=utf-8", examplePrimary: "https://example.com/pricing", exampleSecondary: "source=linkedin,medium=paid-social,campaign=q2-demand,content=video-a" }, "seo-checklist": { primaryPlaceholder: "", helperText: "Generates a practical launch checklist grouped by SEO workstream.", secondaryVisible: false, outputExtension: "md", outputMime: "text/markdown;charset=utf-8", examplePrimary: "" }, "ai-suite": { primaryPlaceholder: "scan-id-from-results-page", helperText: "Provide a scan id from the results page to generate AI insights.", secondaryVisible: false, outputExtension: "json", outputMime: "application/json;charset=utf-8" } };
function profileForTool(slug: ToolSlug): ToolUiProfile { return { ...DEFAULT_PROFILE, ...PROFILE_BY_TOOL[slug] }; }

/** Renders the `backticked` parts of a guide line as code. */
export function Guide({ text }: { text: string }) {
  return text.split("`").map((part, i) =>
    i % 2 ? <code key={i} className="break-words rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground">{part}</code> : part,
  );
}

export function ToolWorkbench({ slug, initialScanId }: { slug: ToolSlug; initialScanId?: string }) {
  const [primary, setPrimary] = useState(initialScanId ?? "");
  const [secondary, setSecondary] = useState("");
  const [output, setOutput] = useState<string>("");
  const [pending, setPending] = useState(false);
  const [asyncMode, setAsyncMode] = useState(true);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const profile = useMemo(() => profileForTool(slug), [slug]);
  const supportsAsync = slug === "bulk" || slug === "compare" || slug === "ai-suite";

  function buildIdempotencyKey(): string { return `${slug}-${Date.now()}-${Math.random().toString(36).slice(2)}`; }

  async function pollJobUntilTerminal(pollUrl: string): Promise<Record<string, unknown>> {
    const maxPolls = 60;
    for (let attempt = 0; attempt < maxPolls; attempt += 1) {
      await new Promise((r) => setTimeout(r, 2000));
      const res = await fetch(pollUrl, { headers: { "cache-control": "no-store" } });
      const p = (await res.json().catch(() => ({}))) as { error?: string; job?: { status?: string } };
      if (!res.ok) return p as Record<string, unknown>;
      setOutput(pretty({ ...p, pollAttempt: attempt + 1 }));
      if (p.job?.status === "COMPLETED" || p.job?.status === "FAILED") return p as Record<string, unknown>;
    }
    return { error: "Polling timed out." };
  }

  async function run() {
    setPending(true); setCopyStatus("idle");
    try {
      if (slug === "bulk") { const urls = lineList(primary); const r = await fetch("/api/bulk-scan", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": buildIdempotencyKey() }, body: JSON.stringify({ urls, async: supportsAsync && asyncMode }) }); const p = (await r.json().catch(() => ({}))) as { async?: boolean; pollUrl?: string }; setOutput(pretty(p)); if (p.async && p.pollUrl) { const f = await pollJobUntilTerminal(p.pollUrl); setOutput(pretty(f)); }
      } else if (slug === "compare") { const urls = lineList(primary); const r = await fetch("/api/compare", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": buildIdempotencyKey() }, body: JSON.stringify({ urls, async: supportsAsync && asyncMode }) }); const p = (await r.json().catch(() => ({}))) as { async?: boolean; pollUrl?: string }; setOutput(pretty(p)); if (p.async && p.pollUrl) { const f = await pollJobUntilTerminal(p.pollUrl); setOutput(pretty(f)); }
      } else if (slug === "vitals") { const r = await fetch(`/api/vitals?url=${encodeURIComponent(primary)}`); setOutput(pretty(await r.json()));
      } else if (slug === "ai-suite") { const r = await fetch("/api/ai-suite", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": buildIdempotencyKey() }, body: JSON.stringify({ scanId: primary, async: supportsAsync && asyncMode }) }); const p = (await r.json().catch(() => ({}))) as { async?: boolean; pollUrl?: string }; setOutput(pretty(p)); if (p.async && p.pollUrl) { const f = await pollJobUntilTerminal(p.pollUrl); setOutput(pretty(f)); }
      } else { const r = await fetch(`/api/tools/${slug}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ primary, secondary }) }); const p = (await r.json().catch(() => ({}))) as { error?: string; output?: string; generatedAt?: number }; if (!r.ok) { setOutput(pretty(p)); return; } setOutput(p.output ?? pretty(p)); }
    } catch (error) { setOutput(pretty({ error: error instanceof Error ? error.message : "Tool execution failed" })); }
    finally { setPending(false); }
  }

  function loadExample() { setPrimary(profile.examplePrimary ?? ""); setSecondary(profile.exampleSecondary ?? ""); setOutput(""); setCopyStatus("idle"); }
  async function copyOutput() { if (!output) return; try { await navigator.clipboard.writeText(output); setCopyStatus("copied"); } catch { setCopyStatus("failed"); } }
  function downloadOutput() { if (!output) return; const b = new Blob([output], { type: profile.outputMime }); const u = window.URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = `${slug}-output.${profile.outputExtension}`; a.click(); window.URL.revokeObjectURL(u); }

  return (
    <div className="grid items-stretch gap-4 lg:grid-cols-2">
      <Card className="m-rise" style={{ "--d": "100ms" } as React.CSSProperties}>
        <CardHeader>
          <CardTitle>Input</CardTitle>
          <CardDescription className="leading-relaxed"><Guide text={profile.helperText} /></CardDescription>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3">
          <label htmlFor="tool-primary" className="-mb-1.5 text-sm font-medium">Primary</label>
          <Textarea id="tool-primary" value={primary} onChange={(e) => setPrimary(e.target.value)} className="min-h-52 flex-1 rounded-xl bg-background font-mono text-sm leading-relaxed" placeholder={profile.primaryPlaceholder} rows={profile.primaryRows} />
          {profile.secondaryVisible ? <><label htmlFor="tool-secondary" className="-mb-1.5 text-sm font-medium">Secondary</label><Input id="tool-secondary" value={secondary} onChange={(e) => setSecondary(e.target.value)} className="h-11 rounded-xl bg-background font-mono" placeholder={profile.secondaryPlaceholder ?? "Secondary input (optional)"} /></> : null}
          {supportsAsync ? <label className="flex cursor-pointer items-center gap-2.5 self-start py-1 text-sm text-muted-foreground"><Switch checked={asyncMode} onCheckedChange={setAsyncMode} />Async mode</label> : null}
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="lg" onClick={run} disabled={pending}>{pending ? <LoaderCircle className="animate-spin" /> : <Play />}{pending ? "Running…" : "Run tool"}</Button>
            {profile.examplePrimary ? <Button size="lg" variant="outline" onClick={loadExample} disabled={pending}><FlaskConical />Load example</Button> : null}
          </div>
        </CardContent>
      </Card>

      <Card className="m-rise min-w-0" style={{ "--d": "180ms" } as React.CSSProperties}>
        <CardHeader className="grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <CardTitle>Output</CardTitle>
            <CardDescription role="status">{pending ? "Working on it…" : output ? "Ready to copy or download." : "Your result appears here."}</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={copyOutput} disabled={!output}>{copyStatus === "copied" ? <Check className="m-pop text-primary" /> : <Copy />}{copyStatus === "copied" ? "Copied" : "Copy"}</Button>
            <Button variant="outline" size="sm" onClick={downloadOutput} disabled={!output}><Download />Download</Button>
          </div>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col">
          <div className={cn("flex min-h-72 flex-1 flex-col overflow-hidden rounded-xl border bg-background", pending && "m-shimmer")}>
            {output ? (
              <pre tabIndex={0} className="m-rise max-h-[480px] flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed">{output}</pre>
            ) : (
              <div className="grid flex-1 place-items-center p-6 text-center">
                <div>
                  <ToolArt slug={slug} className={cn("mx-auto h-24 opacity-50 grayscale", pending && "m-pulse")} />
                  <p className="mt-4 text-sm text-muted-foreground">{pending ? "Running the tool" : "Run the tool to see output."}</p>
                </div>
              </div>
            )}
          </div>
          {copyStatus === "failed" ? <p role="alert" className="mt-2 text-sm text-destructive">Copy failed.</p> : null}
        </CardContent>
      </Card>
    </div>
  );
}
