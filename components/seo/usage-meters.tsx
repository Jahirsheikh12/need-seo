import { Meter } from "@/components/seo/score";
import type { PlanTier, UsageState } from "@/lib/contracts";
import { PLAN_LIMITS } from "@/lib/plans";

// PLAN_LIMITS uses 9999 to mean "no limit".
export const UNLIMITED = 9999;

/** This month's usage against the plan's limits. Used on the dashboard and in billing. */
export function UsageMeters({ usage, plan }: { usage: UsageState; plan: PlanTier }) {
  const limits = PLAN_LIMITS[plan];
  const rows = [
    ["Audits", usage.scansUsedThisMonth, limits.scansPerMonth],
    ["Site audits", usage.siteAuditsUsedThisMonth, limits.siteAuditsPerMonth],
    ["Bulk runs", usage.bulkRunsUsedThisMonth, limits.bulkRunsPerMonth],
    ["AI credits", usage.aiCreditsUsedThisMonth, limits.aiCreditsPerMonth],
  ] as const;

  return (
    <dl className="grid gap-x-10 gap-y-5 rounded-2xl border bg-card p-6 sm:grid-cols-2 lg:grid-cols-4 sm:p-7">
      {rows.map(([label, used, limit]) => {
        const percent = limit >= UNLIMITED ? 0 : (used / limit) * 100;
        return (
          <div key={label} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3 sm:block">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="sm:mt-1">
                <span className="font-display text-3xl tracking-tight tabular-nums">{used}</span>
                <span className="ml-1.5 text-muted-foreground">{limit >= UNLIMITED ? "used, no limit" : `of ${limit}`}</span>
              </dd>
            </div>
            {limit >= UNLIMITED ? null : <Meter percent={percent} tone={percent >= 100 ? "text-bad" : percent >= 66 ? "text-warn" : undefined} />}
          </div>
        );
      })}
    </dl>
  );
}
