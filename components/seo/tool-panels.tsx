import { FileInput, FileOutput, Lightbulb, type LucideIcon } from "lucide-react";
import { ToolArt } from "@/components/seo/art";
import { Reveal } from "@/components/seo/motion";
import { Guide, ToolWorkbench } from "@/components/seo/tool-workbench";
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
    inputSpec: ["Primary: One URL per line.", "Async mode: Recommended for larger batches.", "Limit: Trimmed by plan caps automatically."],
    outputSpec: ["Queued/completed job status.", "Per-URL scan summary with score and issue counts.", "Failed URL list for retries."],
    proTip: "Use async mode and poll completion to avoid request timeouts on larger runs.",
  },
  compare: {
    objective: "Benchmark up to 5 URLs side-by-side and identify the strongest page.",
    inputSpec: ["Primary: 2-5 URLs, one per line.", "Async mode: Enables queue-based comparison jobs.", "Plan limits apply automatically."],
    outputSpec: ["Winner URL + score.", "Per-page critical/warning counts.", "Failure diagnostics for non-scannable pages."],
    proTip: "Compare your page against the top ranking competitor pages for the same query intent.",
  },
  schema: {
    objective: "Generate JSON-LD schema with support for Website, Article, Product, and FAQ formats.",
    inputSpec: ["Primary: Entity/title (or FAQ lines like `Question|Answer`).", "Secondary: `key=value` pairs (or JSON).", "Supported keys vary by schema type."],
    outputSpec: ["Validated JSON-LD block ready to paste.", "Type-specific fields with safe defaults.", "Normalized absolute URLs where required."],
    proTip: "For FAQ schema, enter one `Question|Answer` pair per line in the primary input.",
  },
  serp: {
    objective: "Preview SERP title/description and detect likely truncation or weak snippets.",
    inputSpec: ["Primary: SEO title candidate.", "Secondary: `url=...` and `description=...`.", "Description defaults if omitted."],
    outputSpec: ["Rendered text preview block.", "Length + pixel estimates.", "Practical truncation/readability warnings."],
    proTip: "Keep title around 50-60 chars and description around 140-155 chars.",
  },
  vitals: {
    objective: "Fetch Core Web Vitals snapshot from PSI for a single URL.",
    inputSpec: ["Primary: Absolute URL.", "Secondary: Not used.", "Requires PSI API key in environment."],
    outputSpec: ["LCP, CLS, INP, FCP, TTFB metrics.", "Graceful fallback when unavailable.", "Machine-readable JSON response."],
    proTip: "Run this repeatedly after fixes to validate real-world improvements.",
  },
  "robots-txt": {
    objective: "Generate a policy-safe robots.txt with bot, allow/disallow, and crawl delay controls.",
    inputSpec: ["Primary: Site URL.", "Secondary: `bot=...`, `allow=...`, `disallow=...`.", "Pipe-separated paths for multi-rules."],
    outputSpec: ["Robots directives for the selected bot.", "Sitemap pointer to root sitemap.xml.", "Consistent formatting for deployment."],
    proTip: "Use default bot `*` unless you need bot-level overrides.",
  },
  "open-graph": {
    objective: "Generate social metadata for high-fidelity sharing previews.",
    inputSpec: ["Primary: OG title.", "Secondary: `description=...`, `url=...`, `image=...`.", "Special characters escaped automatically."],
    outputSpec: ["OG + Twitter card tags.", "Escaped safe HTML attributes.", "Direct drop-in snippet for `<head>`."],
    proTip: "Keep OG image at 1200x630 for consistent rendering.",
  },
  "meta-tags": {
    objective: "Generate SEO baseline meta tags including canonical + robots directives.",
    inputSpec: ["Primary: HTML title value.", "Secondary: `description=...`, `canonical=...`, `robots=...`.", "Values are normalized."],
    outputSpec: ["Title + description + viewport + robots + canonical.", "Escaped values safe for HTML.", "Ready-to-use snippet."],
    proTip: "Set canonical to the preferred indexable URL.",
  },
  hreflang: {
    objective: "Build alternate locale tags for international indexing.",
    inputSpec: ["Primary: `locale,path` per line.", "Secondary: `url=...` for base origin.", "x-default added if missing."],
    outputSpec: ["Full `<link rel=\"alternate\" hreflang>` set.", "Absolute URLs for each locale path.", "x-default safeguard."],
    proTip: "Each localized page should reciprocally reference all variants.",
  },
  "keyword-density": {
    objective: "Analyze topical coverage with keyword/phrase density.",
    inputSpec: ["Primary: Raw page content.", "Secondary: `keyword=...`, `phrases=a|b|c`.", "Stop words filtered."],
    outputSpec: ["Target keyword density and count.", "Top keyword table with percentages.", "Phrase-level frequency stats."],
    proTip: "Use phrase stats to prevent over-optimization.",
  },
  redirects: {
    objective: "Generate redirect rules across multiple platforms.",
    inputSpec: ["Primary: `from,to,status` per line.", "Secondary: `format=nginx|apache|netlify|vercel|csv`.", "Status defaults to 301."],
    outputSpec: ["Platform-specific redirect syntax.", "Consistent status-code mapping.", "Bulk-ready multiline output."],
    proTip: "Use 301 for permanent moves, 302 only for temporary.",
  },
  "sitemap-generator": {
    objective: "Generate XML sitemap with optional per-URL metadata.",
    inputSpec: ["`url|lastmod|changefreq|priority` per line.", "Duplicate URLs removed automatically.", "Metadata fields optional."],
    outputSpec: ["Valid XML sitemap structure.", "Optional `<lastmod>` when date valid.", "Normalized entries with safe bounds."],
    proTip: "Include high-value landing pages first.",
  },
  "disavow-generator": {
    objective: "Prepare Google disavow entries from raw domains or URLs.",
    inputSpec: ["One domain or URL per line.", "`#` lines preserved as comments.", "Normalized to `domain:` entries."],
    outputSpec: ["Upload-ready text for Search Console.", "Sanitized domain extraction.", "Preserved comments."],
    proTip: "Disavow conservatively; only for clearly toxic domains.",
  },
  "word-counter": {
    objective: "Evaluate content length and readability signals.",
    inputSpec: ["Primary: Draft or published body copy.", "Secondary: Not used.", "Supports long-form text."],
    outputSpec: ["Words, chars, sentences, paragraphs.", "Reading + speaking time.", "Flesch readability score."],
    proTip: "Use readability metrics to improve scanability.",
  },
  "utm-builder": {
    objective: "Generate campaign-tracked URLs with UTM parameters.",
    inputSpec: ["Primary: Base destination URL.", "Secondary: `source=...`, `medium=...`, `campaign=...`.", "Existing params preserved."],
    outputSpec: ["Final tracked URL.", "Parameter summary for QA.", "Safe encoding via URLSearchParams."],
    proTip: "Keep UTM naming consistent across teams.",
  },
  "seo-checklist": {
    objective: "Generate an actionable implementation checklist.",
    inputSpec: ["Primary: Not required.", "Secondary: Not required.", "Standardized best-practice checklist."],
    outputSpec: ["Markdown checklist by workstream.", "Launch-ready baseline tasks.", "Practical execution sequence."],
    proTip: "Convert unchecked items into tracked tickets.",
  },
  "ai-suite": {
    objective: "Run AEO/GEO/PSEO analysis from an existing scan report.",
    inputSpec: ["Primary: Existing `scanId` from results.", "Secondary: Not used.", "Async mode supported."],
    outputSpec: ["AI visibility scores (AEO/GEO/PSEO).", "Recommendations with citation likelihood.", "Provider/fallback-safe JSON."],
    proTip: "Regenerate after major fixes to track gains.",
  },
};

function Spec({ icon: Icon, title, lines }: { icon: LucideIcon; title: string; lines: string[] }) {
  return (
    <div className="bg-card p-6">
      <h3 className="flex items-center gap-2 font-semibold tracking-normal"><Icon className="size-4 text-primary" />{title}</h3>
      <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
        {lines.map((line) => <li key={line}><Guide text={line} /></li>)}
      </ul>
    </div>
  );
}

export function ToolPanel({ slug, initialScanId }: { slug: ToolSlug; initialScanId?: string }) {
  const meta = TOOL_CONFIG[slug];
  const playbook = PLAYBOOK[slug];

  return (
    <div className="space-y-14 pt-10 sm:pt-14">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
        <div className="m-rise">
          <h1 className="text-3xl font-bold sm:text-5xl">{meta.title}</h1>
          <p className="mt-4 max-w-xl leading-relaxed text-muted-foreground sm:text-lg">{playbook.objective}</p>
        </div>
        <div className="m-fade order-first rounded-3xl border bg-card p-6 md:order-none"><ToolArt slug={slug} className="mx-auto h-32 sm:h-40" /></div>
      </div>

      <ToolWorkbench slug={slug} initialScanId={initialScanId} />

      <section className="space-y-5">
        <h2 className="text-2xl font-bold">Execution Guide</h2>
        <Reveal>
          <div className="grid gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-3">
            <Spec icon={FileInput} title="Input" lines={playbook.inputSpec} />
            <Spec icon={FileOutput} title="Output" lines={playbook.outputSpec} />
            <Spec icon={Lightbulb} title="Pro tip" lines={[playbook.proTip ?? "Use sane defaults first, then tune with real production data."]} />
          </div>
        </Reveal>
      </section>
    </div>
  );
}
