"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import { CATEGORIES, levelOf, LEVELS } from "@/components/seo/score";
import { TOOL_GROUPS } from "@/components/seo/tool-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { CheckCategory, CheckResult } from "@/lib/contracts";
import type { ToolSlug } from "@/lib/tools";
import { cn } from "@/lib/utils";

/** Checks one of the tools can fix, by check key. */
const FIXED_BY: Record<string, ToolSlug> = {
  title_exists: "meta-tags", title_length: "serp", meta_description_exists: "meta-tags", meta_description_length: "serp",
  canonical_exists: "meta-tags", canonical_absolute: "meta-tags", canonical_target: "meta-tags", indexable: "meta-tags", crawlable: "robots-txt", ai_crawlers: "robots-txt", viewport: "meta-tags",
  open_graph_title: "open-graph", open_graph_description: "open-graph", open_graph_image: "open-graph", twitter_card: "open-graph",
  schema_jsonld: "schema", robots_txt: "robots-txt", sitemap_xml: "sitemap-generator",
  word_count: "word-counter", vitals_lcp: "vitals", vitals_cls: "vitals", vitals_inp: "vitals", vitals_fcp: "vitals", vitals_ttfb: "vitals",
};
const TOOLS = TOOL_GROUPS.flatMap(({ tools }) => tools);

export function toolFor(check: Pick<CheckResult, "key">) {
  return TOOLS.find(({ slug }) => slug === FIXED_BY[check.key]);
}

/** What the engine saw, the evidence for it, and the way to the fix. */
export function IssueDetail({ check, pageUrl }: { check: CheckResult; pageUrl?: string }) {
  const tool = levelOf(check) === "passed" ? undefined : toolFor(check);
  // Counts repeat the finding, so only quoted page text is shown as evidence.
  const quotes = (check.evidence ?? []).filter((item) => !/^\d+$/.test(item) && item !== check.description);
  return (
    <div className="space-y-4">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[7rem_1fr]">
        <dt className="text-muted-foreground">Found</dt>
        <dd className="min-w-0 break-words">{check.description}</dd>
        {quotes.length ? (
          <>
            <dt className="text-muted-foreground">On the page</dt>
            <dd className="min-w-0 space-y-1 font-mono text-sm break-words">{quotes.map((quote) => <p key={quote}>{quote}</p>)}</dd>
          </>
        ) : null}
        <dt className="text-muted-foreground">Check</dt>
        <dd>{check.title}</dd>
        <dt className="text-muted-foreground">Cost</dt>
        <dd>{check.scoreImpact ? `${check.scoreImpact} of 100 points` : "No points lost"}</dd>
      </dl>
      {tool ? (
        <Button asChild variant="outline">
          <Link href={pageUrl ? `/${tool.slug}?url=${encodeURIComponent(pageUrl)}` : `/${tool.slug}`}>Open {tool.label}<ArrowRight /></Link>
        </Button>
      ) : null}
    </div>
  );
}

export function Issue({ check, pageUrl }: { check: CheckResult; pageUrl?: string }) {
  const passed = levelOf(check) === "passed";
  return (
    <details className="group border-t first:border-t-0">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 px-4 py-3.5 transition-colors hover:bg-foreground/4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{passed ? check.title : check.recommendation}</span>
          <span className="mt-0.5 block text-[15px] break-words text-muted-foreground group-open:hidden">{check.description}</span>
        </span>
        {passed ? <Check aria-label="Passed" className="size-5 shrink-0 text-good" /> : <span className="shrink-0 text-[15px] tabular-nums">−{check.scoreImpact}<span className="sr-only"> points</span></span>}
        <ChevronDown aria-hidden className="size-5 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-6 sm:px-6"><IssueDetail check={check} pageUrl={pageUrl} /></div>
    </details>
  );
}

export function IssueList({ checks, pageUrl }: { checks: CheckResult[]; pageUrl?: string }) {
  const [category, setCategory] = useState<CheckCategory | "">("");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return checks
      .filter((check) => (!category || check.category === category) && (!needle || `${check.title} ${check.description} ${check.recommendation}`.toLowerCase().includes(needle)))
      .sort((a, b) => b.scoreImpact - a.scoreImpact);
  }, [checks, category, query]);

  return (
    <section aria-labelledby="checks-title">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <h2 id="checks-title" className="text-3xl">What to fix</h2>
        <div className="grid gap-3 sm:grid-cols-2 md:w-[28rem]">
          <NativeSelect aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value as CheckCategory | "")}>
            <NativeSelectOption value="">All categories</NativeSelectOption>
            {Object.entries(CATEGORIES).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
          <Input type="search" aria-label="Search checks" placeholder="Search checks" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      </div>
      <p role="status" className="sr-only">{shown.length} checks shown</p>

      <div className="mt-8 space-y-10">
        {LEVELS.map(({ level, label, note, dot }) => {
          const group = shown.filter((check) => levelOf(check) === level);
          if (!group.length) return null;
          return (
            <section key={level} id={level} className="scroll-mt-20" aria-label={label}>
              <h3 className="flex items-baseline gap-3 text-xl">
                <span aria-hidden className={cn("size-2.5 rounded-xs", dot)} />
                {label} <span className="tabular-nums">{group.length}</span>
                <span className="font-sans text-[15px] tracking-normal text-muted-foreground">{note}</span>
              </h3>
              <div className="mt-3 overflow-hidden rounded-2xl border bg-card">
                {group.map((check) => <Issue key={check.key} check={check} pageUrl={pageUrl} />)}
              </div>
            </section>
          );
        })}
        {shown.length === 0 ? (
          <div className="rounded-2xl border bg-card p-8 text-center">
            <p>No checks match.</p>
            <Button variant="outline" className="mt-4" onClick={() => { setCategory(""); setQuery(""); }}>Clear filters</Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
