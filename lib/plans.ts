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
  }
> = {
  FREE: {
    scansPerMonth: 3,
    bulkRunsPerMonth: 1,
    aiCreditsPerMonth: 2,
    bulkMaxUrls: 3,
    compareMaxUrls: 2,
  },
  PRO: {
    scansPerMonth: 9999,
    bulkRunsPerMonth: 100,
    aiCreditsPerMonth: 50,
    bulkMaxUrls: 10,
    compareMaxUrls: 5,
  },
  AI: {
    scansPerMonth: 9999,
    bulkRunsPerMonth: 250,
    aiCreditsPerMonth: 500,
    bulkMaxUrls: 10,
    compareMaxUrls: 5,
  },
};

export const PLAN_DISPLAY: Record<PlanTier, { name: string; price: string; description: string }> = {
  FREE: {
    name: "Free",
    price: "$0",
    description: "Try core SEO auditing with limited monthly usage.",
  },
  PRO: {
    name: "Pro",
    price: "$19/mo",
    description: "Unlimited scans plus full productivity tools.",
  },
  AI: {
    name: "AI Suite",
    price: "$49/mo",
    description: "Everything in Pro plus AI optimization insights.",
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
