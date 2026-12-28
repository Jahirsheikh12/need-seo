import { Meter, Odometer } from "@/components/seo/score";
import type { PlanTier, UsageState } from "@/lib/contracts";
import { PLAN_LIMITS } from "@/lib/plans";

// PLAN_LIMITS uses 9999 to mean "no limit".
const UNLIMITED = 9999;

/** This month's usage against the plan's limits. Used on the dashboard and in billing. */
export function UsageMeters({ usage, plan }: { usage: UsageState; plan: PlanTier }) {
  const limits = PLAN_LIMITS[plan];
  const rows = [
    { label: "Scans this month", used: usage.scansUsedThisMonth, limit: limits.scansPerMonth },
    { label: "Bulk runs", used: usage.bulkRunsUsedThisMonth, limit: limits.bulkRunsPerMonth },
    { label: "AI credits", used: usage.aiCreditsUsedThisMonth, limit: limits.aiCreditsPerMonth },
  ];

  return (
    <dl className="grid gap-px overflow-hidden rounded-2xl border bg-border sm:grid-cols-3">
      {rows.map(({ label, used, limit }, i) => {
        const percent = limit >= UNLIMITED ? 0 : (used / limit) * 100;
        return (
          <div key={label} className="bg-card p-6">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="mt-3">
              <span className="text-4xl font-bold leading-[1.15] tracking-tight"><Odometer value={used} /></span>
              <span className="ml-2 text-sm text-muted-foreground">{limit >= UNLIMITED ? "Unlimited" : `of ${limit}`}</span>
              {limit >= UNLIMITED ? null : (
                <div className="mt-4"><Meter percent={percent} delay={i * 100} className={percent >= 100 ? "bg-bad" : percent >= 66 ? "bg-warn" : undefined} /></div>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
