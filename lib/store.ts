import { randomUUID } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import type {
  AISuiteResult,
  AuditReport,
  ExportArtifact,
  ShareTokenRecord,
  SubscriptionRecord,
  UserProfile,
  UsageState,
  WebhookAuditEvent,
} from "@/lib/contracts";
import { now } from "@/lib/core/time";
import { emptyUsage } from "@/lib/usage";

type DbState = {
  users: Map<string, UserProfile>;
  scans: Map<string, AuditReport>;
  usage: Map<string, UsageState>;
  aiResults: Map<string, AISuiteResult>;
  subscriptions: Map<string, SubscriptionRecord>;
  shareTokens: Map<string, ShareTokenRecord>;
  exports: Map<string, ExportArtifact>;
  webhookEvents: Map<string, WebhookAuditEvent>;
};

declare global {
  var __seoPlatformDb: DbState | undefined;
  var __convexClient: ConvexHttpClient | undefined;
}

const convexUrl = process.env.CONVEX_URL ?? process.env.NEXT_PUBLIC_CONVEX_URL;
const useConvex = Boolean(convexUrl);

function getConvexClient(): ConvexHttpClient {
  if (!convexUrl) {
    throw new Error("Convex URL is not configured");
  }

  if (!global.__convexClient) {
    global.__convexClient = new ConvexHttpClient(convexUrl);
    if (process.env.CONVEX_ADMIN_KEY) {
      (global.__convexClient as unknown as { setAdminAuth?: (token: string) => void }).setAdminAuth?.(
        process.env.CONVEX_ADMIN_KEY,
      );
    }
  }

  return global.__convexClient;
}

async function convexFunction<T>(name: string, args: unknown): Promise<T> {
  const client = getConvexClient();
  return (await (client as unknown as { function: (path: string, componentPath: string | undefined, args: unknown) => Promise<unknown> }).function(
    name,
    undefined,
    args,
  )) as T;
}

function createState(): DbState {
  return {
    users: new Map(),
    scans: new Map(),
    usage: new Map(),
    aiResults: new Map(),
    subscriptions: new Map(),
    shareTokens: new Map(),
    exports: new Map(),
    webhookEvents: new Map(),
  };
}

function db(): DbState {
  if (!global.__seoPlatformDb) {
    global.__seoPlatformDb = createState();
  }
  return global.__seoPlatformDb;
}

export async function getOrCreateUser(userId: string): Promise<UserProfile> {
  if (useConvex) {
    return convexFunction<UserProfile>("users:getOrCreateUser", { userId });
  }

  const state = db();
  const existing = state.users.get(userId);
  if (existing) return existing;

  const created: UserProfile = {
    id: userId,
    locale: "en-US",
    plan: "FREE",
    createdAt: now(),
    updatedAt: now(),
  };

  state.users.set(userId, created);
  state.usage.set(userId, emptyUsage(userId, created.plan));
  return created;
}

export async function updateUserPlan(userId: string, plan: UserProfile["plan"]): Promise<UserProfile> {
  if (useConvex) {
    return convexFunction<UserProfile>("users:updatePlan", { userId, plan });
  }

  const state = db();
  const user = await getOrCreateUser(userId);
  const updated = { ...user, plan, updatedAt: now() };
  state.users.set(userId, updated);

  const usage = state.usage.get(userId);
  if (usage) {
    state.usage.set(userId, { ...usage, tier: plan });
  }

  return updated;
}

export async function getUsage(userId: string): Promise<UsageState> {
  if (useConvex) {
    const usage = await convexFunction<UsageState | null>("usage:getByUser", { userId });
    if (usage) return usage;
    const user = await getOrCreateUser(userId);
    const initial = emptyUsage(userId, user.plan);
    await convexFunction("usage:upsert", initial);
    return initial;
  }

  const state = db();
  const usage = state.usage.get(userId);
  if (usage) return usage;

  const user = await getOrCreateUser(userId);
  const created = emptyUsage(userId, user.plan);
  state.usage.set(userId, created);
  return created;
}

export async function setUsage(usage: UsageState): Promise<void> {
  if (useConvex) {
    await convexFunction("usage:upsert", usage);
    return;
  }

  db().usage.set(usage.userId, usage);
}

export async function saveScan(report: AuditReport): Promise<void> {
  if (useConvex) {
    await convexFunction("scans:save", {
      scanId: report.scanId,
      userId: report.userId,
      completedAt: report.completedAt,
      status: report.status,
      reportJson: JSON.stringify(report),
    });
    return;
  }

  db().scans.set(report.scanId, report);
}

export async function getScan(scanId: string): Promise<AuditReport | undefined> {
  if (useConvex) {
    const reportJson = await convexFunction<string | null>("scans:getByScanId", { scanId });
    if (!reportJson) return undefined;
    return JSON.parse(reportJson) as AuditReport;
  }

  return db().scans.get(scanId);
}

export async function listScansByUser(userId: string): Promise<AuditReport[]> {
  if (useConvex) {
    const rows = await convexFunction<string[]>("scans:listByUser", { userId });
    return rows.map((value) => JSON.parse(value) as AuditReport).sort((a, b) => b.completedAt - a.completedAt);
  }

  return Array.from(db().scans.values())
    .filter((scan) => scan.userId === userId)
    .sort((a, b) => b.completedAt - a.completedAt);
}

export async function saveAiResult(result: AISuiteResult, userId: string): Promise<void> {
  if (useConvex) {
    await convexFunction("aiResults:save", {
      scanId: result.scanId,
      userId,
      generatedAt: result.generatedAt,
      resultJson: JSON.stringify(result),
    });
    return;
  }

  db().aiResults.set(result.scanId, result);
}

export async function getAiResult(scanId: string): Promise<AISuiteResult | undefined> {
  if (useConvex) {
    const resultJson = await convexFunction<string | null>("aiResults:getByScanId", { scanId });
    if (!resultJson) return undefined;
    return JSON.parse(resultJson) as AISuiteResult;
  }

  return db().aiResults.get(scanId);
}

export async function saveShareToken(scanId: string, userId: string, ttlHours = 24 * 14): Promise<ShareTokenRecord> {
  const record: ShareTokenRecord = {
    token: randomUUID(),
    scanId,
    userId,
    createdAt: now(),
    expiresAt: now() + ttlHours * 60 * 60 * 1000,
  };

  if (useConvex) {
    await convexFunction("shares:save", record);
    return record;
  }

  db().shareTokens.set(record.token, record);
  return record;
}

export async function getShareToken(token: string): Promise<ShareTokenRecord | undefined> {
  if (useConvex) {
    const record = await convexFunction<ShareTokenRecord | null>("shares:getByToken", { token });
    if (!record) return undefined;
    if (record.expiresAt && record.expiresAt < now()) return undefined;
    return record;
  }

  const found = db().shareTokens.get(token);
  if (!found) return undefined;
  if (found.expiresAt && found.expiresAt < now()) {
    db().shareTokens.delete(token);
    return undefined;
  }
  return found;
}

export async function saveExport(artifact: ExportArtifact): Promise<void> {
  if (useConvex) {
    await convexFunction("exports:save", {
      exportId: artifact.id,
      userId: artifact.userId,
      scanId: artifact.scanId,
      format: artifact.format,
      r2Key: artifact.r2Key,
      body: artifact.body,
      expiresAt: artifact.expiresAt,
      createdAt: artifact.createdAt,
    });
    return;
  }

  db().exports.set(artifact.id, artifact);
}

export async function getExport(exportId: string): Promise<ExportArtifact | undefined> {
  if (useConvex) {
    const artifact = await convexFunction<ExportArtifact | null>("exports:getByExportId", { exportId });
    return artifact ?? undefined;
  }

  return db().exports.get(exportId);
}

export async function saveWebhookEvent(event: WebhookAuditEvent): Promise<void> {
  if (useConvex) {
    await convexFunction("webhooks:saveEvent", {
      eventId: event.id,
      provider: event.provider,
      eventType: event.eventType,
      rawPayload: event.rawPayload,
      signatureValid: event.signatureValid,
      processed: event.processed,
      createdAt: event.createdAt,
      error: event.error,
    });
    return;
  }

  db().webhookEvents.set(event.id, event);
}

export async function upsertSubscription(subscription: SubscriptionRecord): Promise<void> {
  if (useConvex) {
    await convexFunction("webhooks:upsertSubscription", subscription);
    return;
  }

  db().subscriptions.set(subscription.subscriptionId, subscription);
}
