import type { SubscriptionRecord } from "@/lib/contracts";
import { env } from "@/lib/env";
import { toPlan, toSubscriptionStatus } from "@/lib/billing/dodo";
import { getDodoClient } from "@/lib/billing/dodo-client";
import { listSubscriptions, upsertSubscription } from "@/lib/store";

type DodoRetrievedSubscriptionLike = {
  subscription_id?: string;
  status?: string;
  product_id?: string;
  previous_billing_date?: string;
  next_billing_date?: string;
  metadata?: Record<string, string | undefined>;
  customer?: {
    customer_id?: string;
    metadata?: Record<string, string | undefined>;
  };
};

function parseEpoch(iso: string | undefined, fallback: number): number {
  if (!iso) return fallback;
  const parsed = Date.parse(iso);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function extractUserId(remote: DodoRetrievedSubscriptionLike, local: SubscriptionRecord): string {
  return (
    remote.metadata?.userId ||
    remote.metadata?.user_id ||
    remote.customer?.metadata?.userId ||
    remote.customer?.metadata?.user_id ||
    local.userId
  );
}

function normalizeRemoteSubscription(remote: DodoRetrievedSubscriptionLike, local: SubscriptionRecord): SubscriptionRecord {
  const userId = extractUserId(remote, local);
  const now = Date.now();
  return {
    userId,
    provider: "dodo",
    customerId: remote.customer?.customer_id ?? local.customerId,
    subscriptionId: remote.subscription_id ?? local.subscriptionId,
    status: toSubscriptionStatus(remote.status),
    plan: toPlan(remote.product_id ?? undefined),
    currentPeriodStart: parseEpoch(remote.previous_billing_date, local.currentPeriodStart),
    currentPeriodEnd: parseEpoch(remote.next_billing_date, local.currentPeriodEnd),
    updatedAt: now,
  };
}

type SyncResult = {
  synced: number;
  failed: number;
  touchedUserIds: string[];
  errors: Array<{ subscriptionId: string; error: string }>;
};

export async function syncSubscriptionsFromProvider(options?: {
  subscriptionIds?: string[];
}): Promise<SyncResult> {
  if (env.billingMode !== "live") {
    return { synced: 0, failed: 0, touchedUserIds: [], errors: [] };
  }
  if (!env.dodoApiKey) {
    return {
      synced: 0,
      failed: 0,
      touchedUserIds: [],
      errors: [{ subscriptionId: "global", error: "DODO_PAYMENTS_API_KEY is not configured" }],
    };
  }

  const stored = await listSubscriptions();
  const byId = new Map(stored.map((subscription) => [subscription.subscriptionId, subscription]));
  const targets =
    options?.subscriptionIds && options.subscriptionIds.length > 0
      ? Array.from(new Set(options.subscriptionIds))
      : Array.from(byId.keys());

  const dodo = getDodoClient();
  const touchedUserIds = new Set<string>();
  const errors: Array<{ subscriptionId: string; error: string }> = [];
  let synced = 0;
  let failed = 0;

  for (const subscriptionId of targets) {
    const local = byId.get(subscriptionId);
    if (!local) {
      continue;
    }

    try {
      const remote = (await dodo.subscriptions.retrieve(subscriptionId)) as unknown as DodoRetrievedSubscriptionLike;
      const normalized = normalizeRemoteSubscription(remote, local);
      await upsertSubscription(normalized);
      touchedUserIds.add(normalized.userId);
      synced += 1;
    } catch (error) {
      failed += 1;
      errors.push({
        subscriptionId,
        error: error instanceof Error ? error.message : "Unknown provider sync error",
      });
    }
  }

  return {
    synced,
    failed,
    touchedUserIds: Array.from(touchedUserIds),
    errors,
  };
}
