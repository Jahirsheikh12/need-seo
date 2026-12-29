"use client";

import { useState } from "react";
import { ToolArt } from "@/components/seo/art";
import { EXAMPLE } from "@/components/seo/example-report";
import { Issue, IssueDetail, toolFor } from "@/components/seo/issues";
import { cn } from "@/lib/utils";

const PAGE = "https://example.com/";
const CHECKS = EXAMPLE.checks.slice(0, 8);

/** The real report, small enough to try: a list beside its detail, or an accordion on a phone. */
export function ReportTour() {
  const [open, setOpen] = useState(1);
  const check = CHECKS[open];
  const tool = toolFor(check);
  return (
    <div data-ui className="overflow-hidden rounded-2xl border bg-card">
      <div className="lg:hidden">{CHECKS.slice(0, 5).map((item) => <Issue key={item.key} check={item} pageUrl={PAGE} />)}</div>
      <div className="hidden lg:grid lg:grid-cols-2">
        <ul className="border-r p-3">
          {CHECKS.map((item, i) => (
            <li key={item.key}>
              <button
                type="button"
                aria-pressed={i === open}
                onClick={() => setOpen(i)}
                className={cn("flex min-h-14 w-full cursor-pointer items-center gap-4 rounded-md px-4 py-2 text-left transition-colors hover:bg-foreground/5", i === open && "bg-primary/8 hover:bg-primary/8")}
              >
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-xs", item.severity === "CRITICAL" ? "bg-bad" : "bg-warn")} />
                <span className="flex-1">{item.recommendation}</span>
                <span className="tabular-nums">−{item.scoreImpact}<span className="sr-only"> points</span></span>
              </button>
            </li>
          ))}
        </ul>
        <div aria-live="polite" className="p-10">
          <div key={check.key} className="m-fade space-y-6">
            <h3 className="text-3xl">{check.recommendation}</h3>
            <IssueDetail check={check} pageUrl={PAGE} />
            {tool ? <div className="grid h-40 place-items-center rounded-lg bg-ground"><ToolArt slug={tool.slug} className="h-28" /></div> : null}
          </div>
        </div>
      </div>
    </div>
  );
}
