"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Copy, Download } from "lucide-react";
import { AiFixes } from "@/components/seo/ai-fixes";
import { Meter, scoreTone, ScoreGauge } from "@/components/seo/score";
import { TOOL_SPECS } from "@/components/seo/tool-specs";
import { Button } from "@/components/ui/button";
import { downloadText, toCsv } from "@/lib/csv";
import type { AISuiteResult } from "@/lib/contracts";
import type { ToolSlug } from "@/lib/tools";
import { cn } from "@/lib/utils";

export type ResultData = Record<string, unknown> & { output?: string; async?: boolean; pollUrl?: unknown };

const bare = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

function parse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function Stats({ items }: { items: [label: string, value: string | number, tone?: string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3">
      {items.map(([label, value, tone]) => (
        <div key={label} className="flex flex-col-reverse justify-end">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className={cn("font-display text-3xl tracking-tight tabular-nums", tone)}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type PageScore = { scanId: string; url: string; score: number; note: string; best?: boolean };

function PageScores({ pages, failed }: { pages: PageScore[]; failed: string[] }) {
  return (
    <>
      <ul className="-mx-3">
        {[...pages].sort((a, b) => b.score - a.score).map(({ scanId, url, score, note, best }) => (
          <li key={scanId}>
            <Link href={`/results/${scanId}`} className="group flex items-center gap-4 rounded-lg p-3 transition-colors hover:bg-foreground/5">
              <ScoreGauge score={score} className="size-14 shrink-0 text-[0.45rem]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{bare(url)}</span>
                <span className="block text-sm text-muted-foreground">{note}</span>
                {best ? <span className="block text-sm font-medium text-good">Best score</span> : null}
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-[3px]" />
            </Link>
          </li>
        ))}
      </ul>
      {failed.length ? <p className="mt-4 text-sm text-bad">Couldn&apos;t open: {failed.map(bare).join(", ")}</p> : null}
    </>
  );
}

// Google's published thresholds: [good up to, poor above], in the unit shown.
const VITALS = [
  ["lcp", "Largest paint", "s", 2.5, 4],
  ["inp", "Response to taps", "s", 0.2, 0.5],
  ["cls", "Layout shift", "", 0.1, 0.25],
  ["fcp", "First paint", "s", 1.8, 3],
  ["ttfb", "Server response", "s", 0.8, 1.8],
] as const;

function Readable({ slug, data, text }: { slug: ToolSlug; data: ResultData; text: string }) {
  if (slug === "bulk") {
    const reports = (data.reports ?? []) as { scanId: string; url: string; overallScore: number; status: string; summary: { critical: number; warnings: number } }[];
    return (
      <PageScores
        failed={(data.failedUrls ?? []) as string[]}
        pages={reports.map(({ scanId, url, overallScore, status, summary }) => ({ scanId, url, score: overallScore, note: status === "FAILED" ? "Couldn't open this page" : `${summary.critical} critical, ${summary.warnings} warnings` }))}
      />
    );
  }
  if (slug === "compare") {
    const rows = (data.comparisons ?? []) as { scanId: string; url: string; score: number; critical: number; warnings: number }[];
    const winner = (data.winner as { scanId?: string } | null)?.scanId;
    return (
      <PageScores
        failed={(data.failedUrls ?? []) as string[]}
        pages={rows.map(({ scanId, url, score, critical, warnings }) => ({ scanId, url, score, note: `${critical} critical, ${warnings} warnings`, best: scanId === winner }))}
      />
    );
  }
  if (slug === "vitals") {
    const metrics = data.metrics as Record<string, number | undefined> | undefined;
    if (!metrics) return <p>Speed data isn&apos;t available right now. It comes from Google PageSpeed, which may not be set up on this site or may have no data for this page.</p>;
    return (
      <Stats
        items={VITALS.map(([key, label, unit, good, poor]) => {
          const value = metrics[key];
          return typeof value === "number" ? [label, `${value.toFixed(2)}${unit ? ` ${unit}` : ""}`, value <= good ? "text-good" : value <= poor ? "text-warn" : "text-bad"] : [label, "No data"];
        })}
      />
    );
  }
  if (slug === "ai-suite") {
    const result = data.result as AISuiteResult | undefined;
    if (!result) return null;
    const scores = [["Answer engines (AEO)", result.aeoScore], ["Generative search (GEO)", result.geoScore], ["Programmatic pages (PSEO)", result.pseoScore]] as const;
    return (
      <div className="space-y-8">
        <div className="flex items-center gap-5">
          <ScoreGauge score={Math.round(result.aiVisibilityScore)} className="size-28 shrink-0 text-[0.8rem]" />
          <div>
            <p className="font-display text-2xl tracking-tight">AI visibility</p>
            <p className="mt-1 text-muted-foreground">Chance of being cited: {result.citationsLikelihood.toLowerCase()}</p>
          </div>
        </div>
        <ul className="space-y-4">
          {scores.map(([label, score]) => (
            <li key={label}>
              <p className="mb-2 flex justify-between gap-4"><span>{label}</span><span className="font-medium tabular-nums">{Math.round(score)}</span></p>
              <Meter percent={score} tone={scoreTone(score)} />
            </li>
          ))}
        </ul>
        <div>
          <h3 className="text-xl">What to improve</h3>
          <ol className="mt-3 list-decimal space-y-3 pl-5 marker:text-muted-foreground">
            {result.recommendations.map((item) => <li key={item} className="pl-1">{item}</li>)}
          </ol>
        </div>
        {result.fixes ? <AiFixes fixes={result.fixes} /> : null}
        <p className="text-sm text-muted-foreground">Written by {result.model}. Check the facts before you publish.</p>
      </div>
    );
  }
  if (slug === "word-counter") {
    const count = parse<Record<string, number>>(text);
    if (!count) return null;
    const minutes = (value: number) => (value < 1 ? `${Math.max(1, Math.round(value * 60))} s` : `${value.toFixed(1)} min`);
    return (
      <Stats
        items={[
          ["Words", count.words], ["Characters", count.characters], ["Sentences", count.sentences], ["Paragraphs", count.paragraphs],
          ["To read", minutes(count.readingMinutes)], ["To say aloud", minutes(count.speakingMinutes)],
          ["Words per sentence", count.avgWordsPerSentence], ["Reading ease", Math.round(count.fleschReadingEase)],
        ]}
      />
    );
  }
  if (slug === "keyword-density") {
    type Row = { count: number; densityPercent: number };
    const stats = parse<Row & { keyword: string; hits: number; wordCount: number; topKeywords: (Row & { keyword: string })[]; phraseStats: (Row & { phrase: string })[] }>(text);
    if (!stats) return null;
    const rows = [...stats.phraseStats.map(({ phrase, ...row }) => ({ word: phrase, ...row })), ...stats.topKeywords.map(({ keyword, ...row }) => ({ word: keyword, ...row }))];
    const most = Math.max(1, ...rows.map(({ count }) => count));
    return (
      <div className="space-y-7">
        <Stats items={[[`"${stats.keyword}"`, `${stats.hits}×`], ["Of all words", `${stats.densityPercent}%`], ["Words in total", stats.wordCount]]} />
        <ul className="space-y-3">
          {rows.map(({ word, count, densityPercent }, i) => (
            <li key={`${word}-${i}`} className="grid grid-cols-[minmax(0,8rem)_1fr_4.5rem] items-center gap-4">
              <span className="truncate">{word}</span>
              <Meter percent={(count / most) * 100} />
              <span className="text-right text-sm tabular-nums text-muted-foreground">{count}, {densityPercent}%</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  if (slug === "serp") {
    const [, url, title, description, , ...facts] = text.split("\n");
    const warnings = (facts.find((line) => line.startsWith("Warnings: ")) ?? "").slice(10);
    return (
      <div className="space-y-6">
        <div className="rounded-lg border bg-background p-5 font-[Arial,sans-serif]">
          <p className="truncate text-sm">{bare(url).split("/").join(" › ")}</p>
          <p className="mt-1.5 text-xl leading-snug text-[#1a0dab] dark:text-[#99c3ff]">{title}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{description}</p>
        </div>
        {warnings && warnings !== "None" ? (
          <ul className="space-y-2 text-warn">{warnings.split(" | ").map((line) => <li key={line}>{line}</li>)}</ul>
        ) : (
          <p className="text-good">The title and description both fit.</p>
        )}
      </div>
    );
  }
  return null;
}

export function ToolResult({ slug, data }: { slug: ToolSlug; data: ResultData }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const { file } = TOOL_SPECS[slug];
  const text = typeof data.output === "string" ? data.output : JSON.stringify(data, null, 2);
  const readable = Readable({ slug, data, text });

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied("yes");
      setTimeout(() => setCopied(null), 1800);
    } catch {
      setCopied("no");
    }
  }

  function download() {
    if (slug === "bulk" || slug === "compare") {
      const rows = (data.reports ?? data.comparisons ?? []) as { url: string; overallScore?: number; score?: number; critical?: number; warnings?: number; summary?: { critical: number; warnings: number } }[];
      const failed = (data.failedUrls ?? []) as string[];
      downloadText(`${slug}.csv`, toCsv([
        ["Page", "Score", "Critical", "Warnings"],
        ...rows.map((row) => [row.url, row.overallScore ?? row.score, row.summary?.critical ?? row.critical, row.summary?.warnings ?? row.warnings]),
        ...failed.map((page) => [page, "Couldn't open"]),
      ]), "text/csv;charset=utf-8");
      return;
    }
    const name = slug === "robots-txt" ? "robots.txt" : slug === "sitemap-generator" ? "sitemap.xml" : `${slug}.${file?.ext ?? "json"}`;
    downloadText(name, text, file?.mime ?? "application/json;charset=utf-8");
  }

  const code = <pre tabIndex={0} aria-label="Output" className="max-h-[30rem] overflow-auto rounded-lg bg-muted p-4 font-mono text-[13px] leading-relaxed">{text}</pre>;

  return (
    <div className="m-fade p-5 sm:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">Result</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={copy}>{copied === "yes" ? <Check className="text-good" /> : <Copy />}{copied === "yes" ? "Copied" : "Copy"}</Button>
          <Button variant="outline" size="sm" onClick={download}><Download />{slug === "bulk" || slug === "compare" ? "CSV" : "Download"}</Button>
        </div>
      </div>
      {copied === "no" ? <p role="alert" className="mb-4 text-sm text-destructive">Your browser blocked copying. Select the text and copy it instead.</p> : null}
      {readable ? (
        <>
          {readable}
          <details className="group mt-7 border-t pt-2">
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-muted-foreground hover:text-foreground">Raw data</summary>
            {code}
          </details>
        </>
      ) : code}
    </div>
  );
}
