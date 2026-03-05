import { describe, expect, it } from "bun:test";
import { consumeFeature, canUseFeature, emptyUsage, resetIfNeeded } from "../../lib/usage";

describe("usage contracts", () => {
  it("enforces free plan scan limits", () => {
    let usage = emptyUsage("user_free", "FREE");
    usage = consumeFeature(usage, "scan");
    usage = consumeFeature(usage, "scan");
    usage = consumeFeature(usage, "scan");
    expect(canUseFeature(usage, "scan").ok).toBe(false);
  });

  it("increments counters by feature type", () => {
    let usage = emptyUsage("user_pro", "PRO");
    usage = consumeFeature(usage, "bulk");
    usage = consumeFeature(usage, "ai");

    expect(usage.bulkRunsUsedThisMonth).toBe(1);
    expect(usage.aiCreditsUsedThisMonth).toBe(1);
    expect(usage.scansUsedThisMonth).toBe(0);
  });

  it("resets usage when period changes", () => {
    const usage = {
      ...emptyUsage("user_ai", "AI"),
      scansUsedThisMonth: 99,
      bulkRunsUsedThisMonth: 44,
      aiCreditsUsedThisMonth: 11,
      periodKey: "2000-01",
    };

    const reset = resetIfNeeded(usage, "AI");
    expect(reset.periodKey).not.toBe("2000-01");
    expect(reset.scansUsedThisMonth).toBe(0);
    expect(reset.bulkRunsUsedThisMonth).toBe(0);
    expect(reset.aiCreditsUsedThisMonth).toBe(0);
  });
});
