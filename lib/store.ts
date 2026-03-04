import { randomUUID } from "node:crypto";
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

export function getOrCreateUser(userId: string): UserProfile {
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

export function updateUserPlan(userId: string, plan: UserProfile["plan"]): UserProfile {
  const state = db();
  const user = getOrCreateUser(userId);
  const updated = { ...user, plan, updatedAt: now() };
  state.users.set(userId, updated);
  const usage = state.usage.get(userId);
  if (usage) {
    state.usage.set(userId, { ...usage, tier: plan });
  }
  return updated;
}

export function getUsage(userId: string): UsageState {
  const state = db();
  const usage = state.usage.get(userId);
  if (usage) return usage;
  const user = getOrCreateUser(userId);
  const created = emptyUsage(userId, user.plan);
  state.usage.set(userId, created);
  return created;
}

export function setUsage(usage: UsageState): void {
  db().usage.set(usage.userId, usage);
}

export function saveScan(report: AuditReport): void {
  db().scans.set(report.scanId, report);
}

export function getScan(scanId: string): AuditReport | undefined {
  return db().scans.get(scanId);
}

export function listScansByUser(userId: string): AuditReport[] {
  return Array.from(db().scans.values())
    .filter((scan) => scan.userId === userId)
    .sort((a, b) => b.completedAt - a.completedAt);
}

export function saveAiResult(result: AISuiteResult): void {
  db().aiResults.set(result.scanId, result);
}

export function getAiResult(scanId: string): AISuiteResult | undefined {
  return db().aiResults.get(scanId);
}

export function saveShareToken(scanId: string, userId: string, ttlHours = 24 * 14): ShareTokenRecord {
  const token = randomUUID();
  const record: ShareTokenRecord = {
    token,
    scanId,
    userId,
    createdAt: now(),
    expiresAt: now() + ttlHours * 60 * 60 * 1000,
  };
  db().shareTokens.set(token, record);
  return record;
}

export function getShareToken(token: string): ShareTokenRecord | undefined {
  const found = db().shareTokens.get(token);
  if (!found) return undefined;
  if (found.expiresAt && found.expiresAt < now()) {
    db().shareTokens.delete(token);
    return undefined;
  }
  return found;
}

export function saveExport(artifact: ExportArtifact): void {
  db().exports.set(artifact.id, artifact);
}

export function getExport(exportId: string): ExportArtifact | undefined {
  return db().exports.get(exportId);
}

export function saveWebhookEvent(event: WebhookAuditEvent): void {
  db().webhookEvents.set(event.id, event);
}

export function upsertSubscription(subscription: SubscriptionRecord): void {
  db().subscriptions.set(subscription.subscriptionId, subscription);
}
