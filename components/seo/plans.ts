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
      `${limits.bulkRunsPerMonth} bulk ${limits.bulkRunsPerMonth === 1 ? "run" : "runs"} of ${limits.bulkMaxUrls} pages`,
      `Compare ${limits.compareMaxUrls} pages at once`,
      `${limits.aiCreditsPerMonth} AI search scores a month`,
    ],
  };
});

export const LIMIT_ROWS: { label: string; values: string[] }[] = [
  ["Audits a month", "scansPerMonth"],
  ["Bulk runs a month", "bulkRunsPerMonth"],
  ["Pages in a bulk run", "bulkMaxUrls"],
  ["Pages in a comparison", "compareMaxUrls"],
  ["AI search scores a month", "aiCreditsPerMonth"],
].map(([label, key]) => ({ label, values: TIERS.map((tier) => amount(PLAN_LIMITS[tier][key as keyof (typeof PLAN_LIMITS)[PlanTier]])) }));
