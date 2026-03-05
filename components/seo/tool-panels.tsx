import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { ToolWorkbench } from "@/components/seo/tool-workbench";
import { TOOL_CONFIG, type ToolSlug } from "@/lib/tools";

type ToolPlaybook = {
  objective: string;
  inputSpec: string[];
  outputSpec: string[];
  proTip?: string;
};

const PLAYBOOK: Record<ToolSlug, ToolPlaybook> = {
  bulk: {
    objective: "Run a batched SEO audit across multiple URLs with quota-aware processing.",
    inputSpec: [
      "Primary: One URL per line.",
      "Async mode: Recommended for larger batches.",
      "Limit: Trimmed by plan caps automatically.",
    ],
    outputSpec: [
      "Queued/completed job status.",
      "Per-URL scan summary with score and issue counts.",
      "Failed URL list for retries.",
    ],
    proTip: "Use async mode and poll completion to avoid request timeouts on larger runs.",
  },
  compare: {
    objective: "Benchmark up to 5 URLs side-by-side and identify the strongest page.",
    inputSpec: [
      "Primary: 2-5 URLs, one per line.",
      "Async mode: Enables queue-based comparison jobs.",
      "Plan limits apply automatically.",
    ],
    outputSpec: [
      "Winner URL + score.",
      "Per-page critical/warning counts.",
      "Failure diagnostics for non-scannable pages.",
    ],
    proTip: "Compare your page against the top ranking competitor pages for the same query intent.",
  },
  schema: {
    objective: "Generate JSON-LD schema with support for Website, Article, Product, and FAQ formats.",
    inputSpec: [
      "Primary: Entity/title (or FAQ lines like `Question|Answer`).",
      "Secondary: `key=value` pairs (or JSON). Example `type=product,url=...,price=...`.",
      "Supported keys vary by schema type.",
    ],
    outputSpec: [
      "Validated JSON-LD block ready to paste into your page.",
      "Type-specific fields with safe defaults.",
      "Normalized absolute URLs where required.",
    ],
    proTip: "For FAQ schema, enter one `Question|Answer` pair per line in the primary input.",
  },
  serp: {
    objective: "Preview SERP title/description and detect likely truncation or weak snippets.",
    inputSpec: [
      "Primary: SEO title candidate.",
      "Secondary: `url=...` and `description=...`.",
      "Description defaults if omitted.",
    ],
    outputSpec: [
      "Rendered text preview block.",
      "Length + pixel estimates.",
      "Practical truncation/readability warnings.",
    ],
    proTip: "Keep title around 50-60 chars and description around 140-155 chars for stable rendering.",
  },
  vitals: {
    objective: "Fetch Core Web Vitals snapshot from PSI for a single URL.",
    inputSpec: [
      "Primary: Absolute URL.",
      "Secondary: Not used.",
      "Requires PSI API key in environment for full enrichment.",
    ],
    outputSpec: [
      "LCP, CLS, INP, FCP, TTFB metrics.",
      "Graceful fallback when provider is unavailable.",
      "Machine-readable JSON response.",
    ],
    proTip: "Run this repeatedly after performance fixes to validate real-world improvements.",
  },
  "robots-txt": {
    objective: "Generate a policy-safe robots.txt with bot, allow/disallow, and crawl delay controls.",
    inputSpec: [
      "Primary: Site URL (origin used for sitemap path).",
      "Secondary: `bot=...`, `allow=...`, `disallow=...`, `crawl-delay=...`.",
      "Multiple paths for allow/disallow can be pipe-separated.",
    ],
    outputSpec: [
      "Robots directives for the selected bot.",
      "Sitemap pointer to root sitemap.xml.",
      "Consistent formatting for direct deployment.",
    ],
    proTip: "Use specific bot directives only when you need bot-level overrides; default bot `*` is safer.",
  },
  "open-graph": {
    objective: "Generate social metadata for high-fidelity sharing previews.",
    inputSpec: [
      "Primary: OG title.",
      "Secondary: `description=...`, `url=...`, `image=...`, `type=...`.",
      "Special characters are escaped automatically.",
    ],
    outputSpec: [
      "OG + Twitter card tags.",
      "Escaped safe HTML attributes.",
      "Direct drop-in snippet for `<head>`.",
    ],
    proTip: "Keep OG image at social-friendly dimensions (e.g., 1200x630) for consistent rendering.",
  },
  "meta-tags": {
    objective: "Generate SEO baseline meta tags including canonical + robots directives.",
    inputSpec: [
      "Primary: HTML title value.",
      "Secondary: `description=...`, `canonical=...`, `robots=...`.",
      "Canonical and URL values are normalized.",
    ],
    outputSpec: [
      "Title tag + description + viewport + robots + canonical.",
      "Escaped values safe for HTML.",
      "Ready-to-use snippet.",
    ],
    proTip: "Set canonical to the preferred indexable URL to reduce duplicate-content ambiguity.",
  },
  hreflang: {
    objective: "Build alternate locale tags for international indexing.",
    inputSpec: [
      "Primary: One mapping per line `locale,path`.",
      "Secondary: Base origin using `url=...`.",
      "Adds `x-default` fallback if missing.",
    ],
    outputSpec: [
      "Full `<link rel=\"alternate\" hreflang=\"...\">` set.",
      "Absolute URLs for each locale path.",
      "x-default safeguard.",
    ],
    proTip: "Ensure each localized page reciprocally references all language variants.",
  },
  "keyword-density": {
    objective: "Analyze topical coverage with keyword/phrase density and top term distribution.",
    inputSpec: [
      "Primary: Raw page content or draft copy.",
      "Secondary: `keyword=...`, optional `phrases=a|b|c`.",
      "Stop words are filtered in top-keyword summary.",
    ],
    outputSpec: [
      "Target keyword density and hit count.",
      "Top keyword table with density percentages.",
      "Optional phrase-level frequency stats.",
    ],
    proTip: "Use phrase stats to prevent over-optimization while keeping key entities discoverable.",
  },
  redirects: {
    objective: "Generate redirect rules across multiple deployment platforms.",
    inputSpec: [
      "Primary: One line per rule `from,to,status`.",
      "Secondary: `format=nginx|apache|netlify|vercel|csv`.",
      "Status defaults to 301 when omitted.",
    ],
    outputSpec: [
      "Platform-specific redirect syntax.",
      "Consistent status-code mapping.",
      "Bulk-ready multiline output.",
    ],
    proTip: "Use 301 for permanent content moves and 302 only for temporary experiments.",
  },
  "sitemap-generator": {
    objective: "Generate XML sitemap with optional per-URL metadata.",
    inputSpec: [
      "Primary: `url|lastmod|changefreq|priority` per line.",
      "Duplicate URLs are removed automatically.",
      "Metadata fields are optional.",
    ],
    outputSpec: [
      "Valid XML sitemap structure.",
      "Optional `<lastmod>` when date is valid.",
      "Normalized URL entries with safe priority bounds.",
    ],
    proTip: "Include high-value landing pages first and keep metadata realistic to crawl cadence.",
  },
  "disavow-generator": {
    objective: "Prepare Google disavow entries from raw domains or URLs.",
    inputSpec: [
      "Primary: One domain or URL per line.",
      "Lines starting with `#` are preserved as comments.",
      "Plain domains and URLs are normalized to `domain:` entries.",
    ],
    outputSpec: [
      "Upload-ready text format for Search Console.",
      "Sanitized domain extraction.",
      "Preserved comments/documentation lines.",
    ],
    proTip: "Disavow conservatively; use only for clearly toxic link domains.",
  },
  "word-counter": {
    objective: "Evaluate content length and readability signals for SEO writing quality.",
    inputSpec: [
      "Primary: Draft or published body copy.",
      "Secondary: Not used.",
      "Supports long-form text blocks.",
    ],
    outputSpec: [
      "Words, chars, sentences, paragraphs.",
      "Reading + speaking time estimates.",
      "Flesch readability score and sentence-length stats.",
    ],
    proTip: "Use readability and sentence-length metrics to improve scanability without sacrificing depth.",
  },
  "utm-builder": {
    objective: "Generate campaign-tracked URLs with normalized UTM parameters.",
    inputSpec: [
      "Primary: Base destination URL.",
      "Secondary: `source=...`, `medium=...`, `campaign=...`, optional `term/content`.",
      "Existing query params are preserved.",
    ],
    outputSpec: [
      "Final tracked URL.",
      "Parameter summary object for QA.",
      "Safe encoding via URLSearchParams.",
    ],
    proTip: "Keep UTM naming consistent across teams to preserve analytics grouping quality.",
  },
  "seo-checklist": {
    objective: "Generate an actionable implementation checklist across technical/on-page/distribution.",
    inputSpec: [
      "Primary: Not required.",
      "Secondary: Not required.",
      "Generates a standardized best-practice checklist.",
    ],
    outputSpec: [
      "Markdown checklist grouped by workstream.",
      "Launch-ready baseline tasks.",
      "Practical sequence for execution.",
    ],
    proTip: "Treat this as sprint planning input and convert unchecked items into tracked tickets.",
  },
  "ai-suite": {
    objective: "Run AEO/GEO/PSEO analysis from an existing scan report.",
    inputSpec: [
      "Primary: Existing `scanId` from results page.",
      "Secondary: Not used.",
      "Async mode is supported for queued processing.",
    ],
    outputSpec: [
      "AI visibility score set (AEO/GEO/PSEO).",
      "Recommendations with citation likelihood.",
      "Provider/fallback-safe JSON structure.",
    ],
    proTip: "Regenerate AI analysis after major content or technical fixes to track directional gains.",
  },
};

export function ToolPanel({ slug, initialScanId }: { slug: ToolSlug; initialScanId?: string }) {
  const meta = TOOL_CONFIG[slug];
  const playbook = PLAYBOOK[slug];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">{meta.title}</h1>
        <p className="text-sm text-slate-600">{meta.description}</p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-base font-semibold leading-none tracking-tight">Execution Guide</h2>
          <p className="text-sm text-slate-600">{playbook.objective}</p>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-3">
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Input</p>
            <ul className="space-y-1 text-sm text-slate-700">
              {playbook.inputSpec.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Output</p>
            <ul className="space-y-1 text-sm text-slate-700">
              {playbook.outputSpec.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Pro Tip</p>
            <p className="text-sm text-slate-700">{playbook.proTip ?? "Use sane defaults first, then tune with real production data."}</p>
          </div>
        </CardContent>
      </Card>

      <ToolWorkbench slug={slug} initialScanId={initialScanId} />
    </div>
  );
}
