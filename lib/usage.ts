import type { PlanTier, UsageState } from "@/lib/contracts";
import { periodKeyFromDate } from "@/lib/core/time";
import { PLAN_LIMITS } from "@/lib/plans";

export type UsageFeature = "scan" | "bulk" | "ai";

export function emptyUsage(userId: string, tier: PlanTier): UsageState {
  return {
    userId,
    tier,
    scansUsedThisMonth: 0,
    bulkRunsUsedThisMonth: 0,
    aiCreditsUsedThisMonth: 0,
    periodKey: periodKeyFromDate(),
  };
}

export function resetIfNeeded(usage: UsageState, tier: PlanTier): UsageState {
  const currentPeriod = periodKeyFromDate();
  if (usage.periodKey !== currentPeriod) {
    return emptyUsage(usage.userId, tier);
  }
  return { ...usage, tier };
}

export function canUseFeature(usage: UsageState, feature: UsageFeature): { ok: boolean; reason?: string } {
  const limits = PLAN_LIMITS[usage.tier];
  if (feature === "scan" && usage.scansUsedThisMonth >= limits.scansPerMonth) {
    return { ok: false, reason: "Monthly scan limit reached" };
  }
  if (feature === "bulk" && usage.bulkRunsUsedThisMonth >= limits.bulkRunsPerMonth) {
    return { ok: false, reason: "Monthly bulk scan limit reached" };
  }
  if (feature === "ai" && usage.aiCreditsUsedThisMonth >= limits.aiCreditsPerMonth) {
    return { ok: false, reason: "Monthly AI credit limit reached" };
  }
  return { ok: true };
}

export function consumeFeature(usage: UsageState, feature: UsageFeature): UsageState {
  if (feature === "scan") {
    return { ...usage, scansUsedThisMonth: usage.scansUsedThisMonth + 1 };
  }
  if (feature === "bulk") {
    return { ...usage, bulkRunsUsedThisMonth: usage.bulkRunsUsedThisMonth + 1 };
  }
  return { ...usage, aiCreditsUsedThisMonth: usage.aiCreditsUsedThisMonth + 1 };
}
