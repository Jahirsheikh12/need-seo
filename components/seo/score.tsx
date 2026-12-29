import type { AuditReport, CheckCategory, CheckResult } from "@/lib/contracts";
import { cn } from "@/lib/utils";

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
export const vars = (v: Vars): React.CSSProperties => v;

export type Level = "critical" | "warning" | "minor" | "passed";

/** The engine files a failed check worth 1 or 2 points under GOOD. It still cost points, so it isn't a pass. */
export function levelOf({ severity, scoreImpact }: Pick<CheckResult, "severity" | "scoreImpact">): Level {
  if (severity === "CRITICAL") return "critical";
  if (severity === "WARNING") return "warning";
  return scoreImpact > 0 ? "minor" : "passed";
}

export const LEVELS: { level: Level; label: string; note: string; dot: string }[] = [
  { level: "critical", label: "Critical", note: "Fix these first", dot: "bg-bad" },
  { level: "warning", label: "Warnings", note: "Worth fixing next", dot: "bg-warn" },
  { level: "minor", label: "Minor", note: "One or two points each", dot: "bg-muted-foreground" },
  { level: "passed", label: "Passed", note: "Nothing to do", dot: "bg-good" },
];

export const CATEGORIES: Record<CheckCategory, string> = {
  meta: "Title and description",
  content: "Content",
  technical: "Technical",
  performance: "Performance",
  accessibility: "Accessibility",
  social: "Social sharing",
};

export function scoreTone(score: number) {
  return score >= 80 ? "text-good" : score >= 50 ? "text-warn" : "text-bad";
}

export function Odometer({ value, className }: { value: number; className?: string }) {
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="odo">
        {[...String(value)].map((digit, i) => (
          <span key={i}><span className="m-roll" style={vars({ "--n": digit, "--d": `${i * 90}ms` })} /></span>
        ))}
      </span>
    </span>
  );
}

export function ScoreGauge({ score, className }: { score: number; className?: string }) {
  return (
    <span className={cn("relative grid size-40 place-items-center", scoreTone(score), className)}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="52" fill="none" strokeWidth="8" className="stroke-foreground/10" />
        {score > 0 ? (
          <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="8" pathLength="100" strokeDasharray={`${score} 100`} className="m-arc" />
        ) : null}
      </svg>
      <Odometer value={score} className="font-display text-[2.7em] leading-none tracking-tight" />
    </span>
  );
}

/** A bar for a number that is also written beside it. `tone` is a text colour class. */
export function Meter({ percent, tone = "text-primary" }: { percent: number; tone?: string }) {
  return (
    <span aria-hidden className={cn("block h-2 overflow-hidden rounded-xs bg-foreground/10", tone)}>
      <span className="m-grow-x block h-full rounded-xs bg-current" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </span>
  );
}

/** Score, count per level and score per category. Shared by the private report, the shared one and the home page. */
export function ReportOverview({ report, linked = false }: { report: Pick<AuditReport, "overallScore" | "checks" | "categoryScores">; linked?: boolean }) {
  return (
    <div className="grid rounded-2xl border bg-card md:grid-cols-[auto_1fr] xl:grid-cols-[auto_1fr_1.25fr]">
      <div className="flex items-center justify-center p-7 md:p-8">
        <span className="sr-only">Score out of 100:</span>
        <ScoreGauge score={report.overallScore} className="size-40 text-lg" />
      </div>

      <ul className="flex flex-col justify-center border-t p-5 md:border-t-0 md:border-l md:p-6">
        {LEVELS.map(({ level, label, dot }) => {
          const count = report.checks.filter((check) => levelOf(check) === level).length;
          const row = (
            <>
              <span className={cn("size-2.5 rounded-xs", dot)} />
              <span className="flex-1">{label}</span>
              <span className="font-display text-2xl tabular-nums">{count}</span>
            </>
          );
          const style = "flex min-h-11 items-center gap-3 rounded-md px-2";
          return <li key={level}>{linked && count ? <a href={`#${level}`} className={cn(style, "transition-colors hover:bg-foreground/5")}>{row}</a> : <span className={style}>{row}</span>}</li>;
        })}
      </ul>

      <div className="border-t p-7 md:col-span-2 md:p-8 xl:col-span-1 xl:border-t-0 xl:border-l">
        <h2 className="sr-only">Score by category</h2>
        <ul className="grid gap-x-10 gap-y-4 md:grid-cols-2 xl:grid-cols-1">
          {(Object.entries(CATEGORIES) as [CheckCategory, string][]).map(([category, label]) => {
            const score = Math.round(report.categoryScores[category] ?? 0);
            return (
              <li key={category} className="grid grid-cols-[1fr_2.25rem] items-center gap-x-4 gap-y-1.5 text-[15px] xl:grid-cols-[9.5rem_1fr_2.25rem]">
                <span>{label}</span>
                <span className="text-right font-medium tabular-nums xl:order-last">{score}</span>
                <span className="col-span-2 xl:col-span-1"><Meter percent={score} tone={scoreTone(score)} /></span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
