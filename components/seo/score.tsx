import type { AuditReport, Severity } from "@/lib/contracts";
import { cn } from "@/lib/utils";

type Vars = React.CSSProperties & Record<`--${string}`, string | number>;
export const vars = (v: Vars): React.CSSProperties => v;

export const SEVERITY: Record<Severity, { label: string; rank: number; chip: string }> = {
  CRITICAL: { label: "Critical", rank: 0, chip: "bg-bad/10 text-bad" },
  WARNING: { label: "Warning", rank: 1, chip: "bg-warn/10 text-warn" },
  GOOD: { label: "Good", rank: 2, chip: "bg-good/10 text-good" },
};

export function bySeverity(a: { severity: Severity; scoreImpact: number }, b: { severity: Severity; scoreImpact: number }) {
  return SEVERITY[a.severity].rank - SEVERITY[b.severity].rank || b.scoreImpact - a.scoreImpact;
}

export function SeverityChip({ severity }: { severity: Severity }) {
  const { label, chip } = SEVERITY[severity];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", chip)}>
      <span className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export function scoreTone(score: number) {
  return score >= 80 ? "text-good" : score >= 50 ? "text-warn" : "text-bad";
}

export function Odometer({ value, className }: { value: number; className?: string }) {
  return (
    <span className={className}>
      <span className="sr-only">{value}</span>
      <span aria-hidden className="odo">
        {[...String(value)].map((digit, i) =>
          /\d/.test(digit) ? (
            <span key={i}>
              <span className="m-roll" style={vars({ "--n": digit, "--d": `${i * 90}ms` })} />
            </span>
          ) : (
            <span key={i}>{digit}</span>
          ),
        )}
      </span>
    </span>
  );
}

export function ScoreGauge({ score, className }: { score: number; className?: string }) {
  return (
    <div className={cn("relative grid size-40 place-items-center", scoreTone(score), className)}>
      <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r="50" fill="none" strokeWidth="9" className="stroke-muted" />
        {score > 0 ? (
          <circle cx="60" cy="60" r="50" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" pathLength="100" strokeDasharray={`${score} 100`} className="m-arc" />
        ) : null}
      </svg>
      <Odometer value={score} className="text-[2.6em] font-bold leading-none tracking-tight" />
    </div>
  );
}

export function Meter({ percent, className, delay = 0 }: { percent: number; className?: string; delay?: number }) {
  return (
    <div aria-hidden className="h-2 overflow-hidden rounded-full bg-muted">
      <div className={cn("m-grow-x h-full rounded-full bg-primary", className)} style={vars({ width: `${Math.min(100, Math.max(0, percent))}%`, "--d": `${delay}ms` })} />
    </div>
  );
}

const BAR: Record<string, string> = { "text-good": "bg-good", "text-warn": "bg-warn", "text-bad": "bg-bad" };

/** Score, severity split and category scores. Shared by the private and public report pages. */
export function ReportOverview({ report }: { report: AuditReport }) {
  const { critical, warnings, passed } = report.summary;
  const counts = [
    { label: "Critical", value: critical, text: "text-bad", bar: "bg-bad" },
    { label: "Warnings", value: warnings, text: "text-warn", bar: "bg-warn" },
    { label: "Passed", value: passed, text: "text-good", bar: "bg-good" },
  ];

  return (
    <div className="grid overflow-hidden rounded-2xl border bg-card lg:grid-cols-[auto_1fr_1.1fr]">
      <div className="flex flex-col items-center justify-center gap-3 p-8">
        <ScoreGauge score={report.overallScore} className="size-44 text-lg" />
        <p className="text-sm text-muted-foreground">Overall score</p>
      </div>

      <div className="flex flex-col justify-center gap-6 border-t p-8 lg:border-l lg:border-t-0">
        <dl className="grid grid-cols-3 gap-4 lg:grid-cols-1 lg:gap-3">
          {counts.map(({ label, value, text }) => (
            <div key={label} className="flex flex-col-reverse gap-1 lg:flex-row lg:items-center lg:justify-between">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className={cn("text-3xl font-bold tracking-tight", text)}><Odometer value={value} /></dd>
            </div>
          ))}
        </dl>
        <div aria-hidden className="m-grow-x flex h-2.5 gap-1">
          {counts.map(({ label, value, bar }) => (value > 0 ? <span key={label} className={cn("rounded-full", bar)} style={{ flexGrow: value }} /> : null))}
        </div>
      </div>

      <div className="border-t p-8 lg:border-l lg:border-t-0">
        <h2 className="text-sm font-semibold">Score by category</h2>
        <ul className="mt-5 space-y-4">
          {Object.entries(report.categoryScores).map(([category, raw], i) => {
            const score = Math.round(raw);
            return (
              <li key={category} className="grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm">
                <span className="capitalize text-muted-foreground">{category}</span>
                <Meter percent={score} className={BAR[scoreTone(score)]} delay={150 + i * 70} />
                <span className="text-right font-semibold tabular-nums">{score}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
