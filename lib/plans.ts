import type { PlanTier } from "@/lib/contracts";
import { env } from "@/lib/env";

export const PLAN_LIMITS: Record<
  PlanTier,
  {
    scansPerMonth: number;
    bulkRunsPerMonth: number;
    aiCreditsPerMonth: number;
    bulkMaxUrls: number;
    compareMaxUrls: number;
    projects: number;
    siteAuditsPerMonth: number;
    siteMaxPages: number;
    /** Weekly checks with email alerts, and your own brand on reports. */
    paidExtras: boolean;
  }
> = {
  FREE: {
    scansPerMonth: 3,
    bulkRunsPerMonth: 1,
    aiCreditsPerMonth: 2,
    bulkMaxUrls: 3,
    compareMaxUrls: 2,
    projects: 1,
    siteAuditsPerMonth: 2,
    siteMaxPages: 10,
    paidExtras: false,
  },
  PRO: {
    scansPerMonth: 9999,
    bulkRunsPerMonth: 100,
    aiCreditsPerMonth: 50,
    bulkMaxUrls: 10,
    compareMaxUrls: 5,
    projects: 10,
    siteAuditsPerMonth: 100,
    siteMaxPages: 100,
    paidExtras: true,
  },
  AI: {
    scansPerMonth: 9999,
    bulkRunsPerMonth: 250,
    aiCreditsPerMonth: 500,
    bulkMaxUrls: 10,
    compareMaxUrls: 5,
    projects: 25,
    siteAuditsPerMonth: 250,
    siteMaxPages: 250,
    paidExtras: true,
  },
};

export const PLAN_DISPLAY: Record<PlanTier, { name: string; price: string; description: string }> = {
  FREE: {
    name: "Free",
    price: "$0",
    description: "Audit a few pages and one small site.",
  },
  PRO: {
    name: "Pro",
    price: "$19/mo",
    description: "Whole-site audits, weekly checks and your own brand on reports.",
  },
  AI: {
    name: "AI Suite",
    price: "$49/mo",
    description: "Everything in Pro, with bigger sites and ten times the AI credits.",
  },
};

export function planFromDodoProduct(productId: string | undefined): PlanTier {
  if (!productId) return "FREE";
  const pro = env.dodoProProductId;
  const ai = env.dodoAiProductId;
  if (ai && productId === ai) return "AI";
  if (pro && productId === pro) return "PRO";
  return "FREE";
}
