import type { Plan } from "@/components/seo/pricing-grid";
import { UNLIMITED } from "@/components/seo/usage-meters";
import type { PlanTier } from "@/lib/contracts";
import { PLAN_DISPLAY, PLAN_LIMITS } from "@/lib/plans";

export const TIERS: PlanTier[] = ["FREE", "PRO", "AI"];

const amount = (limit: number) => (limit >= UNLIMITED ? "Unlimited" : String(limit));

/** Written from the limits the server enforces, so the page can't promise something else. */
export const PLANS: Plan[] = TIERS.map((tier) => {
  const limits = PLAN_LIMITS[tier];
  return {
    tier,
    ...PLAN_DISPLAY[tier],
    features: [
      `${amount(limits.scansPerMonth)} audits a month`,
      limits.projects === 1 ? `1 site of up to ${limits.siteMaxPages} pages` : `${limits.projects} sites of up to ${limits.siteMaxPages} pages`,
      ...(limits.paidExtras ? ["Weekly checks with email alerts", "Your logo on reports"] : []),
      `${limits.bulkRunsPerMonth} bulk ${limits.bulkRunsPerMonth === 1 ? "run" : "runs"} of ${limits.bulkMaxUrls} pages`,
      `Compare ${limits.compareMaxUrls} pages at once`,
      `${limits.aiCreditsPerMonth} AI credits a month`,
    ],
  };
});

export const LIMIT_ROWS: { label: string; values: string[] }[] = [
  ["Audits a month", "scansPerMonth"],
  ["Bulk runs a month", "bulkRunsPerMonth"],
  ["Pages in a bulk run", "bulkMaxUrls"],
  ["Pages in a comparison", "compareMaxUrls"],
  ["AI credits a month", "aiCreditsPerMonth"],
  ["Sites", "projects"],
  ["Pages read per site", "siteMaxPages"],
  ["Site audits you start, a month", "siteAuditsPerMonth"],
  ["Weekly checks and email alerts", "paidExtras"],
  ["Your brand on reports", "paidExtras"],
].map(([label, key]) => ({
  label,
  values: TIERS.map((tier) => {
    const value = PLAN_LIMITS[tier][key as keyof (typeof PLAN_LIMITS)[PlanTier]];
    return typeof value === "boolean" ? (value ? "Yes" : "No") : amount(value);
  }),
}));
