import { beforeEach, describe, expect, it } from "bun:test";
import { reconcileAllEntitlementsWithOptions, reconcileUserEntitlementWithOptions } from "../../lib/billing/reconciliation";
import { getOrCreateUser, getUsage, upsertSubscription } from "../../lib/store";

function resetInMemoryStore() {
  (globalThis as { __seoPlatformDb?: unknown }).__seoPlatformDb = undefined;
}

describe("billing reconciliation dry-run contracts", () => {
  beforeEach(() => {
    resetInMemoryStore();
  });

  it("does not mutate user plan or usage when dryRun is true", async () => {
    const userId = "user_dry_run";
    await getOrCreateUser(userId);
    await upsertSubscription({
      userId,
      provider: "dodo",
      customerId: "cust_1",
      subscriptionId: "sub_1",
      status: "active",
      plan: "PRO",
      currentPeriodStart: Date.now() - 5_000,
      currentPeriodEnd: Date.now() + 86_400_000,
      updatedAt: Date.now(),
    });

    const preview = await reconcileUserEntitlementWithOptions(userId, { refreshProvider: false, dryRun: true });
    expect(preview.changed).toBe(true);
    expect(preview.expectedPlan).toBe("PRO");
    expect(preview.user.plan).toBe("FREE");

    const userAfter = await getOrCreateUser(userId);
    const usageAfter = await getUsage(userId);
    expect(userAfter.plan).toBe("FREE");
    expect(usageAfter.tier).toBe("FREE");
  });

  it("updates plan and usage when dryRun is false", async () => {
    const userId = "user_apply_changes";
    await getOrCreateUser(userId);
    await upsertSubscription({
      userId,
      provider: "dodo",
      customerId: "cust_2",
      subscriptionId: "sub_2",
      status: "active",
      plan: "AI",
      currentPeriodStart: Date.now() - 5_000,
      currentPeriodEnd: Date.now() + 86_400_000,
      updatedAt: Date.now(),
    });

    const result = await reconcileUserEntitlementWithOptions(userId, { refreshProvider: false, dryRun: false });
    expect(result.changed).toBe(true);
    expect(result.expectedPlan).toBe("AI");

    const userAfter = await getOrCreateUser(userId);
    const usageAfter = await getUsage(userId);
    expect(userAfter.plan).toBe("AI");
    expect(usageAfter.tier).toBe("AI");
  });

  it("supports global dry-run reconciliation without writes", async () => {
    const userId = "user_global_dry_run";
    await getOrCreateUser(userId);
    await upsertSubscription({
      userId,
      provider: "dodo",
      customerId: "cust_3",
      subscriptionId: "sub_3",
      status: "active",
      plan: "PRO",
      currentPeriodStart: Date.now() - 5_000,
      currentPeriodEnd: Date.now() + 86_400_000,
      updatedAt: Date.now(),
    });

    const summary = await reconcileAllEntitlementsWithOptions({ refreshProvider: false, dryRun: true });
    expect(summary.checked).toBe(1);
    expect(summary.changed).toBe(1);

    const userAfter = await getOrCreateUser(userId);
    expect(userAfter.plan).toBe("FREE");
  });
});
