import type { PlanTier, SubscriptionRecord, UserProfile } from "@/lib/contracts";
import { syncSubscriptionsFromProvider } from "@/lib/billing/provider-sync";
import {
  getLatestSubscriptionByUser,
  getOrCreateUser,
  getUsage,
  listSubscriptions,
  listUsers,
  setUsage,
  updateUserPlan,
} from "@/lib/store";

function effectivePlanForSubscription(
  subscription: SubscriptionRecord | undefined,
  nowEpochMs: number,
): PlanTier {
  if (!subscription) return "FREE";

  const isPeriodActive = subscription.currentPeriodEnd >= nowEpochMs;
  const isPayingState =
    subscription.status === "active" || subscription.status === "trialing" || subscription.status === "past_due";

  if (isPayingState && isPeriodActive) {
    return subscription.plan;
  }

  return "FREE";
}

export async function reconcileUserEntitlement(userId: string): Promise<{
  user: UserProfile;
  expectedPlan: PlanTier;
  changed: boolean;
}> {
  return reconcileUserEntitlementWithOptions(userId, { refreshProvider: false });
}

export async function reconcileUserEntitlementWithOptions(
  userId: string,
  options: { refreshProvider: boolean; dryRun?: boolean },
): Promise<{
  user: UserProfile;
  expectedPlan: PlanTier;
  changed: boolean;
}> {
  if (options.refreshProvider) {
    const allSubscriptions = await listSubscriptions();
    const userSubscriptions = allSubscriptions.filter((subscription) => subscription.userId === userId);
    if (userSubscriptions.length > 0) {
      await syncSubscriptionsFromProvider({
        subscriptionIds: userSubscriptions.map((subscription) => subscription.subscriptionId),
      });
    }
  }

  const user = await getOrCreateUser(userId);
  const subscription = await getLatestSubscriptionByUser(userId);
  const expectedPlan = effectivePlanForSubscription(subscription, Date.now());
  const changed = user.plan !== expectedPlan;

  if (options.dryRun) {
    return {
      user,
      expectedPlan,
      changed,
    };
  }

  const nextUser = changed ? await updateUserPlan(userId, expectedPlan) : user;

  const usage = await getUsage(userId);
  if (usage.tier !== expectedPlan) {
    await setUsage({ ...usage, tier: expectedPlan });
  }

  return {
    user: nextUser,
    expectedPlan,
    changed: nextUser.plan !== user.plan,
  };
}

export async function reconcileAllEntitlements(): Promise<{
  checked: number;
  changed: number;
  synced: number;
  syncFailed: number;
  syncErrors: Array<{ subscriptionId: string; error: string }>;
}> {
  return reconcileAllEntitlementsWithOptions({ refreshProvider: true, dryRun: false });
}

export async function reconcileAllEntitlementsWithOptions(options: {
  refreshProvider: boolean;
  dryRun: boolean;
}): Promise<{
  checked: number;
  changed: number;
  synced: number;
  syncFailed: number;
  syncErrors: Array<{ subscriptionId: string; error: string }>;
}> {
  const syncResult = options.refreshProvider
    ? await syncSubscriptionsFromProvider()
    : { synced: 0, failed: 0, touchedUserIds: [], errors: [] };
  const users = await listUsers();
  const subscriptions = await listSubscriptions();
  const userIds = Array.from(
    new Set([...users.map((user) => user.id), ...subscriptions.map((subscription) => subscription.userId)]),
  );

  let changed = 0;
  for (const userId of userIds) {
    const result = await reconcileUserEntitlementWithOptions(userId, { refreshProvider: false, dryRun: options.dryRun });
    if (result.changed) {
      changed += 1;
    }
  }

  return {
    checked: userIds.length,
    changed,
    synced: syncResult.synced,
    syncFailed: syncResult.failed,
    syncErrors: syncResult.errors,
  };
}
