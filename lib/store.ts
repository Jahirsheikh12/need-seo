import { randomUUID } from "node:crypto";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type {
  AISuiteResult,
  AsyncJobRecord,
  AuditReport,
  BulkJobRecord,
  CompareJobRecord,
  ExportArtifact,
  IdempotencyRecord,
  OpsEvent,
  RateLimitAuditEvent,
  ScanCheckRecord,
  ShareTokenRecord,
  SubscriptionRecord,
  UserProfile,
  UsageState,
  WebhookAuditEvent,
} from "@/lib/contracts";
import { normalizeUserAiPreferences } from "@/lib/ai/provider";
import { now } from "@/lib/core/time";
import { emptyUsage } from "@/lib/usage";

type DbState = {
  users: Map<string, UserProfile>;
  scans: Map<string, AuditReport>;
  usage: Map<string, UsageState>;
  aiResults: Map<string, AISuiteResult>;
  scanChecks: Map<string, ScanCheckRecord[]>;
  bulkJobs: Map<string, BulkJobRecord>;
  compareJobs: Map<string, CompareJobRecord>;
  asyncJobs: Map<string, AsyncJobRecord>;
  subscriptions: Map<string, SubscriptionRecord>;
  shareTokens: Map<string, ShareTokenRecord>;
  exports: Map<string, ExportArtifact>;
  webhookEvents: Map<string, WebhookAuditEvent>;
  rateLimitEvents: Map<string, RateLimitAuditEvent>;
  opsEvents: Map<string, OpsEvent>;
  idempotencyKeys: Map<string, IdempotencyRecord>;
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
  switch (name) {
    case "users:getOrCreateUser":
      return (await client.mutation(api.users.getOrCreateUser, args as never)) as T;
    case "users:updatePlan":
      return (await client.mutation(api.users.updatePlan, args as never)) as T;
    case "users:updateAiPreferences":
      return (
        await client.mutation(
          (api as unknown as { users: { updateAiPreferences: typeof api.users.updatePlan } }).users.updateAiPreferences,
          args as never,
        )
      ) as T;
    case "users:listAll":
      return (await client.query(api.users.listAll, args as never)) as T;
    case "usage:getByUser":
      return (await client.query(api.usage.getByUser, args as never)) as T;
    case "usage:upsert":
      return (await client.mutation(api.usage.upsert, args as never)) as T;
    case "scans:save":
      return (await client.mutation(api.scans.save, args as never)) as T;
    case "scans:getByScanId":
      return (await client.query(api.scans.getByScanId, args as never)) as T;
    case "scans:listByUser":
      return (await client.query(api.scans.listByUser, args as never)) as T;
    case "scanChecks:upsertMany":
      return (await client.mutation(api.scanChecks.upsertMany, args as never)) as T;
    case "scanChecks:listByScan":
      return (await client.query(api.scanChecks.listByScan, args as never)) as T;
    case "bulkJobs:save":
      return (await client.mutation(api.bulkJobs.save, args as never)) as T;
    case "bulkJobs:listByUser":
      return (await client.query(api.bulkJobs.listByUser, args as never)) as T;
    case "compareJobs:save":
      return (await client.mutation(api.compareJobs.save, args as never)) as T;
    case "compareJobs:listByUser":
      return (await client.query(api.compareJobs.listByUser, args as never)) as T;
    case "asyncJobs:save":
      return (await client.mutation(api.asyncJobs.save, args as never)) as T;
    case "asyncJobs:getByJobId":
      return (await client.query(api.asyncJobs.getByJobId, args as never)) as T;
    case "asyncJobs:listByUser":
      return (await client.query(api.asyncJobs.listByUser, args as never)) as T;
    case "asyncJobs:listReady":
      return (await client.query(api.asyncJobs.listReady, args as never)) as T;
    case "asyncJobs:listAll":
      return (await client.query(api.asyncJobs.listAll, args as never)) as T;
    case "aiResults:save":
      return (await client.mutation(api.aiResults.save, args as never)) as T;
    case "aiResults:getByScanId":
      return (await client.query(api.aiResults.getByScanId, args as never)) as T;
    case "shares:save":
      return (await client.mutation(api.shares.save, args as never)) as T;
    case "shares:getByToken":
      return (await client.query(api.shares.getByToken, args as never)) as T;
    case "exports:save":
      return (await client.mutation(api.exports.save, args as never)) as T;
    case "exports:getByExportId":
      return (await client.query(api.exports.getByExportId, args as never)) as T;
    case "webhooks:saveEvent":
      return (await client.mutation(api.webhooks.saveEvent, args as never)) as T;
    case "webhooks:getEventByEventId":
      return (await client.query(api.webhooks.getEventByEventId, args as never)) as T;
    case "webhooks:upsertSubscription":
      return (await client.mutation(api.webhooks.upsertSubscription, args as never)) as T;
    case "subscriptions:getByUser":
      return (await client.query(api.subscriptions.getByUser, args as never)) as T;
    case "subscriptions:listAll":
      return (await client.query(api.subscriptions.listAll, args as never)) as T;
    case "rateLimits:saveEvent":
      return (await client.mutation(api.rateLimits.saveEvent, args as never)) as T;
    case "rateLimits:listRecent":
      return (await client.query(api.rateLimits.listRecent, args as never)) as T;
    case "opsEvents:save":
      return (await client.mutation(api.opsEvents.save, args as never)) as T;
    case "opsEvents:listRecent":
      return (await client.query(api.opsEvents.listRecent, args as never)) as T;
    case "idempotency:save":
      return (await client.mutation(api.idempotency.save, args as never)) as T;
    case "idempotency:get":
      return (await client.query(api.idempotency.get, args as never)) as T;
    default:
      throw new Error(`Unsupported Convex function: ${name}`);
  }
}

function createState(): DbState {
  return {
    users: new Map(),
    scans: new Map(),
    usage: new Map(),
    aiResults: new Map(),
    scanChecks: new Map(),
    bulkJobs: new Map(),
    compareJobs: new Map(),
    asyncJobs: new Map(),
    subscriptions: new Map(),
    shareTokens: new Map(),
    exports: new Map(),
    webhookEvents: new Map(),
    rateLimitEvents: new Map(),
    opsEvents: new Map(),
    idempotencyKeys: new Map(),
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
    aiPreferences: normalizeUserAiPreferences(),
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

export async function updateUserAiPreferences(
  userId: string,
  aiPreferences: UserProfile["aiPreferences"],
): Promise<UserProfile> {
  const normalized = normalizeUserAiPreferences(aiPreferences);
  if (useConvex) {
    return convexFunction<UserProfile>("users:updateAiPreferences", { userId, ...normalized });
  }

  const state = db();
  const user = await getOrCreateUser(userId);
  const updated = { ...user, aiPreferences: normalized, updatedAt: now() };
  state.users.set(userId, updated);
  return updated;
}

export async function listUsers(): Promise<UserProfile[]> {
  if (useConvex) {
    return await convexFunction<UserProfile[]>("users:listAll", {});
  }

  return Array.from(db().users.values());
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
  const normalizedChecks: ScanCheckRecord[] = report.checks.map((check) => ({
    scanId: report.scanId,
    userId: report.userId,
    key: check.key,
    category: check.category,
    severity: check.severity,
    scoreImpact: check.scoreImpact,
    title: check.title,
    recommendation: check.recommendation,
    description: check.description,
    evidence: check.evidence,
    createdAt: report.completedAt,
  }));

  if (useConvex) {
    await convexFunction("scans:save", {
      scanId: report.scanId,
      userId: report.userId,
      completedAt: report.completedAt,
      status: report.status,
      reportJson: JSON.stringify(report),
    });

    await convexFunction("scanChecks:upsertMany", {
      scanId: report.scanId,
      userId: report.userId,
      checks: normalizedChecks.map((check) => ({
        key: check.key,
        category: check.category,
        severity: check.severity,
        scoreImpact: check.scoreImpact,
        title: check.title,
        recommendation: check.recommendation,
        description: check.description,
        evidenceJson: check.evidence?.length ? JSON.stringify(check.evidence) : undefined,
        createdAt: check.createdAt,
      })),
    });
    return;
  }

  db().scans.set(report.scanId, report);
  db().scanChecks.set(report.scanId, normalizedChecks);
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

export async function listScanChecks(scanId: string): Promise<ScanCheckRecord[]> {
  if (useConvex) {
    const rows = await convexFunction<
      Array<{
        scanId: string;
        userId: string;
        key: string;
        category: string;
        severity: string;
        scoreImpact: number;
        title: string;
        recommendation: string;
        description: string;
        evidenceJson?: string;
        createdAt: number;
      }>
    >("scanChecks:listByScan", { scanId });

    return rows.map((row) => ({
      scanId: row.scanId,
      userId: row.userId,
      key: row.key,
      category: row.category as ScanCheckRecord["category"],
      severity: row.severity as ScanCheckRecord["severity"],
      scoreImpact: row.scoreImpact,
      title: row.title,
      recommendation: row.recommendation,
      description: row.description,
      evidence: row.evidenceJson ? (JSON.parse(row.evidenceJson) as string[]) : undefined,
      createdAt: row.createdAt,
    }));
  }

  return db().scanChecks.get(scanId) ?? [];
}

export async function saveBulkJob(job: BulkJobRecord): Promise<void> {
  if (useConvex) {
    await convexFunction("bulkJobs:save", {
      jobId: job.id,
      userId: job.userId,
      urlsJson: JSON.stringify(job.urls),
      scanIdsJson: JSON.stringify(job.scanIds),
      status: job.status,
      summaryJson: JSON.stringify(job.summary),
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    });
    return;
  }

  db().bulkJobs.set(job.id, job);
}

export async function listBulkJobsByUser(userId: string): Promise<BulkJobRecord[]> {
  if (useConvex) {
    const rows = await convexFunction<
      Array<{
        id: string;
        userId: string;
        urlsJson: string;
        scanIdsJson: string;
        status: string;
        summaryJson: string;
        createdAt: number;
        updatedAt: number;
      }>
    >("bulkJobs:listByUser", { userId });

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      urls: JSON.parse(row.urlsJson) as string[],
      scanIds: JSON.parse(row.scanIdsJson) as string[],
      status: row.status as BulkJobRecord["status"],
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      summary: JSON.parse(row.summaryJson) as BulkJobRecord["summary"],
    }));
  }

  return Array.from(db().bulkJobs.values())
    .filter((job) => job.userId === userId)
    .sort((left, right) => right.updatedAt - left.updatedAt);
}

export async function saveCompareJob(job: CompareJobRecord): Promise<void> {
  if (useConvex) {
    await convexFunction("compareJobs:save", {
      jobId: job.id,
      userId: job.userId,
      urlsJson: JSON.stringify(job.urls),
      scanIdsJson: JSON.stringify(job.scanIds),
      status: job.status,
      winnerScanId: job.winnerScanId,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
    });
    return;
  }

  db().compareJobs.set(job.id, job);
}

export async function listCompareJobsByUser(userId: string): Promise<CompareJobRecord[]> {
  if (useConvex) {
    const rows = await convexFunction<
      Array<{
        id: string;
        userId: string;
        urlsJson: string;
        scanIdsJson: string;
        status: string;
        winnerScanId?: string;
        createdAt: number;
        updatedAt: number;
      }>
    >("compareJobs:listByUser", { userId });

    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      urls: JSON.parse(row.urlsJson) as string[],
      scanIds: JSON.parse(row.scanIdsJson) as string[],
      status: row.status as CompareJobRecord["status"],
      winnerScanId: row.winnerScanId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    }));
  }

  return Array.from(db().compareJobs.values())
    .filter((job) => job.userId === userId)
    .sort((left, right) => right.updatedAt - left.updatedAt);
}

export async function saveAsyncJob(job: AsyncJobRecord): Promise<void> {
  if (useConvex) {
    await convexFunction("asyncJobs:save", {
      jobId: job.id,
      userId: job.userId,
      type: job.type,
      status: job.status,
      payloadJson: job.payloadJson,
      outputJson: job.outputJson,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      nextRunAt: job.nextRunAt,
      lastError: job.lastError,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    });
    return;
  }

  db().asyncJobs.set(job.id, job);
}

export async function getAsyncJob(jobId: string): Promise<AsyncJobRecord | undefined> {
  if (useConvex) {
    const row = await convexFunction<AsyncJobRecord | null>("asyncJobs:getByJobId", { jobId });
    return row ?? undefined;
  }

  return db().asyncJobs.get(jobId);
}

export async function listAsyncJobsByUser(userId: string): Promise<AsyncJobRecord[]> {
  if (useConvex) {
    return await convexFunction<AsyncJobRecord[]>("asyncJobs:listByUser", { userId });
  }

  return Array.from(db().asyncJobs.values())
    .filter((job) => job.userId === userId)
    .sort((left, right) => right.updatedAt - left.updatedAt);
}

export async function listReadyAsyncJobs(nowTs: number, limit = 20): Promise<AsyncJobRecord[]> {
  if (useConvex) {
    return await convexFunction<AsyncJobRecord[]>("asyncJobs:listReady", { nowTs, limit });
  }

  return Array.from(db().asyncJobs.values())
    .filter((job) => job.nextRunAt <= nowTs && (job.status === "QUEUED" || job.status === "RETRY"))
    .sort((left, right) => left.nextRunAt - right.nextRunAt)
    .slice(0, Math.min(Math.max(limit, 1), 100));
}

export async function listAsyncJobs(limit = 500): Promise<AsyncJobRecord[]> {
  if (useConvex) {
    return await convexFunction<AsyncJobRecord[]>("asyncJobs:listAll", { limit });
  }

  return Array.from(db().asyncJobs.values())
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, Math.min(Math.max(limit, 1), 2000));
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

export async function getWebhookEventById(eventId: string): Promise<WebhookAuditEvent | undefined> {
  if (useConvex) {
    const event = await convexFunction<WebhookAuditEvent | null>("webhooks:getEventByEventId", { eventId });
    return event ?? undefined;
  }

  return db().webhookEvents.get(eventId);
}

export async function upsertSubscription(subscription: SubscriptionRecord): Promise<void> {
  if (useConvex) {
    await convexFunction("webhooks:upsertSubscription", subscription);
    return;
  }

  db().subscriptions.set(subscription.subscriptionId, subscription);
}

export async function getLatestSubscriptionByUser(userId: string): Promise<SubscriptionRecord | undefined> {
  if (useConvex) {
    const subscription = await convexFunction<SubscriptionRecord | null>("subscriptions:getByUser", { userId });
    return subscription ?? undefined;
  }

  const matches = Array.from(db().subscriptions.values())
    .filter((subscription) => subscription.userId === userId)
    .sort((left, right) => right.updatedAt - left.updatedAt);

  return matches[0];
}

export async function listSubscriptions(): Promise<SubscriptionRecord[]> {
  if (useConvex) {
    return await convexFunction<SubscriptionRecord[]>("subscriptions:listAll", {});
  }

  return Array.from(db().subscriptions.values());
}

export async function saveRateLimitEvent(event: RateLimitAuditEvent): Promise<void> {
  if (useConvex) {
    await convexFunction("rateLimits:saveEvent", {
      eventId: event.id,
      route: event.route,
      key: event.key,
      reason: event.reason,
      blocked: event.blocked,
      createdAt: event.createdAt,
      retryAfterSeconds: event.retryAfterSeconds,
      ip: event.ip,
      userId: event.userId,
      userAgent: event.userAgent,
    });
    return;
  }

  db().rateLimitEvents.set(event.id, event);
}

export async function listRecentRateLimitEvents(limit = 50, route?: string): Promise<RateLimitAuditEvent[]> {
  if (useConvex) {
    return await convexFunction<RateLimitAuditEvent[]>("rateLimits:listRecent", { limit, route });
  }

  const rows = Array.from(db().rateLimitEvents.values());
  const filtered = route ? rows.filter((row) => row.route === route) : rows;
  return filtered.sort((left, right) => right.createdAt - left.createdAt).slice(0, Math.min(Math.max(limit, 1), 200));
}

export async function saveOpsEvent(event: OpsEvent): Promise<void> {
  if (useConvex) {
    await convexFunction("opsEvents:save", {
      eventId: event.id,
      route: event.route,
      event: event.event,
      level: event.level,
      userId: event.userId,
      metadataJson: event.metadataJson,
      createdAt: event.createdAt,
    });
    return;
  }

  db().opsEvents.set(event.id, event);
}

export async function listRecentOpsEvents(params?: {
  route?: string;
  level?: "info" | "warn" | "error";
  limit?: number;
}): Promise<OpsEvent[]> {
  const route = params?.route;
  const level = params?.level;
  const limit = Math.min(Math.max(params?.limit ?? 100, 1), 500);

  if (useConvex) {
    return await convexFunction<OpsEvent[]>("opsEvents:listRecent", { route, level, limit });
  }

  let rows = Array.from(db().opsEvents.values());
  if (route) rows = rows.filter((row) => row.route === route);
  if (level) rows = rows.filter((row) => row.level === level);
  return rows.sort((left, right) => right.createdAt - left.createdAt).slice(0, limit);
}

function idempotencyMapKey(route: string, key: string, userId: string): string {
  return `${route}:${key}:${userId}`;
}

export async function saveIdempotencyRecord(record: IdempotencyRecord): Promise<void> {
  if (useConvex) {
    await convexFunction("idempotency:save", record);
    return;
  }

  db().idempotencyKeys.set(idempotencyMapKey(record.route, record.key, record.userId), record);
}

export async function getIdempotencyRecord(
  route: string,
  key: string,
  userId: string,
): Promise<IdempotencyRecord | undefined> {
  if (useConvex) {
    const row = await convexFunction<IdempotencyRecord | null>("idempotency:get", { route, key, userId });
    return row ?? undefined;
  }

  const row = db().idempotencyKeys.get(idempotencyMapKey(route, key, userId));
  if (!row) return undefined;
  if (row.expiresAt < now()) {
    db().idempotencyKeys.delete(idempotencyMapKey(route, key, userId));
    return undefined;
  }
  return row;
}
