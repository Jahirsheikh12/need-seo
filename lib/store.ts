import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, getTableColumns, inArray, lt, lte, or, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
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
  ShareTokenRecord,
  SubscriptionRecord,
  UserProfile,
  UsageState,
  WebhookAuditEvent,
} from "@/lib/contracts";
import { normalizeUserAiPreferences } from "@/lib/ai/provider";
import { now, periodKeyFromDate } from "@/lib/core/time";
import { getDb } from "@/lib/db";
import {
  aiResults,
  asyncJobs,
  authRateLimit,
  authSession,
  authVerification,
  bulkJobs,
  compareJobs,
  exportArtifacts,
  idempotencyKeys,
  opsEvents,
  rateLimitEvents,
  rateLimits,
  scans,
  shareTokens,
  subscriptions,
  usageCounters,
  users,
  webhookEvents,
} from "@/lib/db/schema";
import { PLAN_LIMITS } from "@/lib/plans";
import { LIMIT_REACHED, type UsageFeature } from "@/lib/usage";

type Defined<T> = {
  [K in keyof T as null extends T[K] ? never : K]: T[K];
} & {
  [K in keyof T as null extends T[K] ? K : never]?: Exclude<T[K], null>;
};

/** The app's records leave empty fields out; the database returns them as null. */
function defined<T extends object>(row: T): Defined<T> {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)) as Defined<T>;
}

/** For upserts: overwrite every column, clearing the ones the new row leaves empty. */
function incoming(table: PgTable) {
  return Object.fromEntries(
    Object.entries(getTableColumns(table)).map(([key, column]) => [key, sql`excluded.${sql.identifier(column.name)}`]),
  );
}

const clamp = (value: number, max: number) => Math.min(Math.max(value, 1), max);

function toUserProfile(row: typeof users.$inferSelect): UserProfile {
  const { aiProvider, aiModel, ...user } = defined(row);
  return { ...user, aiPreferences: normalizeUserAiPreferences({ provider: aiProvider, model: aiModel }) };
}

export async function getOrCreateUser(userId: string): Promise<UserProfile> {
  const db = await getDb();
  const find = () => db.select().from(users).where(eq(users.id, userId));

  let [row] = await find();
  if (!row) {
    const timestamp = now();
    await db.insert(users).values({ id: userId, createdAt: timestamp, updatedAt: timestamp }).onConflictDoNothing();
    [row] = await find();
  }
  return toUserProfile(row);
}

async function updateUser(userId: string, values: Partial<typeof users.$inferInsert>): Promise<UserProfile> {
  await getOrCreateUser(userId);
  const db = await getDb();
  const [row] = await db
    .update(users)
    .set({ ...values, updatedAt: now() })
    .where(eq(users.id, userId))
    .returning();
  return toUserProfile(row);
}

export async function updateUserPlan(userId: string, plan: UserProfile["plan"]): Promise<UserProfile> {
  return updateUser(userId, { plan });
}

export async function updateUserAiPreferences(
  userId: string,
  aiPreferences: UserProfile["aiPreferences"],
): Promise<UserProfile> {
  const { provider, model } = normalizeUserAiPreferences(aiPreferences);
  return updateUser(userId, { aiProvider: provider, aiModel: model ?? null });
}

export async function listUsers(): Promise<UserProfile[]> {
  const db = await getDb();
  return (await db.select().from(users)).map(toUserProfile);
}

/** Moves everything a visitor made into the account they signed in to. */
export async function claimVisitorData(visitorId: string, userId: string): Promise<void> {
  if (visitorId === userId) return;
  await getOrCreateUser(userId);
  const db = await getDb();
  // The empty visitor row stays, so a job still running for the visitor can finish saving
  await db.transaction(async (tx) => {
    for (const table of [scans, aiResults, bulkJobs, compareJobs, asyncJobs, shareTokens, exportArtifacts]) {
      await tx.update(table).set({ userId }).where(eq(table.userId, visitorId));
    }
  });
}

const USAGE_COLUMN = { scan: "scans", bulk: "bulkRuns", ai: "aiCredits" } as const;
const PLAN_LIMIT_KEY = { scan: "scansPerMonth", bulk: "bulkRunsPerMonth", ai: "aiCreditsPerMonth" } as const;

function toUsageState(user: UserProfile, periodKey: string, row?: typeof usageCounters.$inferSelect): UsageState {
  return {
    userId: user.id,
    tier: user.plan,
    scansUsedThisMonth: row?.scans ?? 0,
    bulkRunsUsedThisMonth: row?.bulkRuns ?? 0,
    aiCreditsUsedThisMonth: row?.aiCredits ?? 0,
    periodKey,
  };
}

export async function getUsage(userId: string): Promise<UsageState> {
  const db = await getDb();
  const user = await getOrCreateUser(userId);
  const periodKey = periodKeyFromDate();
  const [row] = await db
    .select()
    .from(usageCounters)
    .where(and(eq(usageCounters.userId, userId), eq(usageCounters.periodKey, periodKey)));
  return toUsageState(user, periodKey, row);
}

export type UsageReservation =
  | { ok: true; usage: UsageState; refund: () => Promise<void> }
  | { ok: false; usage: UsageState; reason: string };

/**
 * Counts one use before the work starts. The limit check and the increment are one statement,
 * so parallel requests can't go over the limit. Call `refund` when the work fails.
 */
export async function reserveUsage(userId: string, feature: UsageFeature): Promise<UsageReservation> {
  const db = await getDb();
  const user = await getOrCreateUser(userId);
  const periodKey = periodKeyFromDate();
  const key = USAGE_COLUMN[feature];
  const column = usageCounters[key];

  const [row] = await db
    .insert(usageCounters)
    .values({ userId, periodKey, [key]: 1 })
    .onConflictDoUpdate({
      target: [usageCounters.userId, usageCounters.periodKey],
      set: { [key]: sql`${column} + 1` },
      setWhere: lt(column, PLAN_LIMITS[user.plan][PLAN_LIMIT_KEY[feature]]),
    })
    .returning();

  if (!row) {
    return { ok: false, usage: await getUsage(userId), reason: LIMIT_REACHED[feature] };
  }

  return {
    ok: true,
    usage: toUsageState(user, periodKey, row),
    refund: () => refundUsage(userId, feature, periodKey),
  };
}

export async function refundUsage(userId: string, feature: UsageFeature, periodKey: string): Promise<void> {
  const db = await getDb();
  const key = USAGE_COLUMN[feature];
  await db
    .update(usageCounters)
    .set({ [key]: sql`greatest(${usageCounters[key]} - 1, 0)` })
    .where(and(eq(usageCounters.userId, userId), eq(usageCounters.periodKey, periodKey)));
}

export async function saveScan(report: AuditReport): Promise<void> {
  const db = await getDb();
  await db
    .insert(scans)
    .values({ id: report.scanId, userId: report.userId, completedAt: report.completedAt, report });
}

// The row says who owns a report: the copy inside the report is from when it was made
const ownedReport = { report: scans.report, userId: scans.userId };

export async function getScan(scanId: string): Promise<AuditReport | undefined> {
  const db = await getDb();
  const [row] = await db.select(ownedReport).from(scans).where(eq(scans.id, scanId));
  return row && { ...row.report, userId: row.userId };
}

export async function listScansByUser(userId: string): Promise<AuditReport[]> {
  const db = await getDb();
  const rows = await db
    .select(ownedReport)
    .from(scans)
    .where(eq(scans.userId, userId))
    .orderBy(desc(scans.completedAt));
  return rows.map((row) => ({ ...row.report, userId: row.userId }));
}

export async function saveBulkJob(job: BulkJobRecord): Promise<void> {
  const db = await getDb();
  await db.insert(bulkJobs).values(job).onConflictDoUpdate({ target: bulkJobs.id, set: incoming(bulkJobs) });
}

export async function listBulkJobsByUser(userId: string): Promise<BulkJobRecord[]> {
  const db = await getDb();
  return db.select().from(bulkJobs).where(eq(bulkJobs.userId, userId)).orderBy(desc(bulkJobs.updatedAt));
}

export async function saveCompareJob(job: CompareJobRecord): Promise<void> {
  const db = await getDb();
  await db.insert(compareJobs).values(job).onConflictDoUpdate({ target: compareJobs.id, set: incoming(compareJobs) });
}

export async function listCompareJobsByUser(userId: string): Promise<CompareJobRecord[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(compareJobs)
    .where(eq(compareJobs.userId, userId))
    .orderBy(desc(compareJobs.updatedAt));
  return rows.map(defined);
}

export async function saveAsyncJob(job: AsyncJobRecord): Promise<void> {
  const db = await getDb();
  await db.insert(asyncJobs).values(job).onConflictDoUpdate({ target: asyncJobs.id, set: incoming(asyncJobs) });
}

export async function getAsyncJob(jobId: string): Promise<AsyncJobRecord | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(asyncJobs).where(eq(asyncJobs.id, jobId));
  return row && defined(row);
}

export async function listAsyncJobsByUser(userId: string): Promise<AsyncJobRecord[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(asyncJobs)
    .where(eq(asyncJobs.userId, userId))
    .orderBy(desc(asyncJobs.updatedAt));
  return rows.map(defined);
}

/** A job still running after this long belongs to a worker that died. */
const JOB_TIMEOUT_MS = 15 * 60_000;

/** Takes the next job that is due, or the given one, and marks it running. Two workers never get the same job. */
export async function claimAsyncJob(jobId?: string): Promise<AsyncJobRecord | undefined> {
  const db = await getDb();
  const timestamp = now();
  const next = db
    .select({ id: asyncJobs.id })
    .from(asyncJobs)
    .where(
      and(
        jobId ? eq(asyncJobs.id, jobId) : undefined,
        or(
          and(inArray(asyncJobs.status, ["QUEUED", "RETRY"]), lte(asyncJobs.nextRunAt, timestamp)),
          and(eq(asyncJobs.status, "RUNNING"), lt(asyncJobs.updatedAt, timestamp - JOB_TIMEOUT_MS)),
        ),
      ),
    )
    .orderBy(asc(asyncJobs.nextRunAt))
    .limit(1)
    .for("update", { skipLocked: true });

  const [row] = await db
    .update(asyncJobs)
    .set({
      status: "RUNNING",
      attempts: sql`${asyncJobs.attempts} + 1`,
      startedAt: timestamp,
      updatedAt: timestamp,
      lastError: null,
    })
    .where(eq(asyncJobs.id, sql`(${next})`))
    .returning();
  return row && defined(row);
}

export async function listAsyncJobs(limit = 500): Promise<AsyncJobRecord[]> {
  const db = await getDb();
  const rows = await db.select().from(asyncJobs).orderBy(desc(asyncJobs.updatedAt)).limit(clamp(limit, 2000));
  return rows.map(defined);
}

export async function saveAiResult(result: AISuiteResult, userId: string): Promise<void> {
  const db = await getDb();
  await db
    .insert(aiResults)
    .values({ scanId: result.scanId, userId, result })
    .onConflictDoUpdate({ target: aiResults.scanId, set: incoming(aiResults) });
}

export async function getAiResult(scanId: string): Promise<AISuiteResult | undefined> {
  const db = await getDb();
  const [row] = await db.select({ result: aiResults.result }).from(aiResults).where(eq(aiResults.scanId, scanId));
  return row?.result;
}

export async function saveShareToken(scanId: string, userId: string, ttlHours = 24 * 14): Promise<ShareTokenRecord> {
  const db = await getDb();
  const record: ShareTokenRecord = {
    token: randomUUID(),
    scanId,
    userId,
    createdAt: now(),
    expiresAt: now() + ttlHours * 60 * 60 * 1000,
  };
  await db.insert(shareTokens).values(record);
  return record;
}

export async function getShareToken(token: string): Promise<ShareTokenRecord | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(shareTokens).where(eq(shareTokens.token, token));
  if (!row || (row.expiresAt && row.expiresAt < now())) return undefined;
  return defined(row);
}

export async function saveExport(artifact: ExportArtifact): Promise<void> {
  const db = await getDb();
  await db.insert(exportArtifacts).values(artifact);
}

export async function getExport(exportId: string): Promise<ExportArtifact | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(exportArtifacts).where(eq(exportArtifacts.id, exportId));
  return row && defined(row);
}

export async function saveWebhookEvent(event: WebhookAuditEvent): Promise<void> {
  const db = await getDb();
  await db
    .insert(webhookEvents)
    .values(event)
    .onConflictDoUpdate({ target: webhookEvents.id, set: incoming(webhookEvents) });
}

export async function getWebhookEventById(eventId: string): Promise<WebhookAuditEvent | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(webhookEvents).where(eq(webhookEvents.id, eventId));
  return row && defined(row);
}

export async function upsertSubscription(subscription: SubscriptionRecord): Promise<void> {
  const db = await getDb();
  await db
    .insert(subscriptions)
    .values(subscription)
    .onConflictDoUpdate({ target: subscriptions.subscriptionId, set: incoming(subscriptions) });
}

export async function getLatestSubscriptionByUser(userId: string): Promise<SubscriptionRecord | undefined> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .orderBy(desc(subscriptions.updatedAt))
    .limit(1);
  return row;
}

export async function listSubscriptions(): Promise<SubscriptionRecord[]> {
  const db = await getDb();
  return db.select().from(subscriptions);
}

/** Counts a request in one statement, so every copy of the app shares the same count. */
export async function countRequest(
  key: string,
  policy: { limit: number; windowMs: number; cooldownMs: number },
): Promise<{ count: number; resetAt: number }> {
  const db = await getDb();
  const timestamp = now();
  const at = (value: number) => sql`${new Date(value).toISOString()}::timestamptz`;
  const expired = sql`${rateLimits.resetAt} <= ${at(timestamp)}`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, resetAt: timestamp + policy.windowMs })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        // The request that goes over the limit starts the cooldown
        resetAt: sql`case
          when ${expired} then excluded.reset_at
          when ${rateLimits.count} = ${policy.limit}::int then ${at(timestamp + policy.cooldownMs)}
          else ${rateLimits.resetAt} end`,
      },
    })
    .returning();
  return row;
}

const LOG_DAYS = 30;

/** Deletes records nobody can use any more. */
export async function deleteExpired(): Promise<void> {
  const db = await getDb();
  const timestamp = now();
  const logsBefore = timestamp - LOG_DAYS * 24 * 60 * 60_000;
  await db.delete(rateLimits).where(lt(rateLimits.resetAt, timestamp));
  await db.delete(idempotencyKeys).where(lt(idempotencyKeys.expiresAt, timestamp));
  await db.delete(shareTokens).where(lt(shareTokens.expiresAt, timestamp));
  await db.delete(exportArtifacts).where(lt(exportArtifacts.expiresAt, timestamp));
  await db.delete(opsEvents).where(lt(opsEvents.createdAt, logsBefore));
  await db.delete(rateLimitEvents).where(lt(rateLimitEvents.createdAt, logsBefore));
  await db.delete(authRateLimit).where(lt(authRateLimit.lastRequest, timestamp - 24 * 60 * 60_000));
  await db.delete(authSession).where(lt(authSession.expiresAt, new Date(timestamp)));
  await db.delete(authVerification).where(lt(authVerification.expiresAt, new Date(timestamp)));
}

export async function saveRateLimitEvent(event: RateLimitAuditEvent): Promise<void> {
  const db = await getDb();
  await db.insert(rateLimitEvents).values(event);
}

export async function listRecentRateLimitEvents(limit = 50, route?: string): Promise<RateLimitAuditEvent[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(rateLimitEvents)
    .where(route ? eq(rateLimitEvents.route, route) : undefined)
    .orderBy(desc(rateLimitEvents.createdAt))
    .limit(clamp(limit, 200));
  return rows.map(defined);
}

export async function saveOpsEvent(event: OpsEvent): Promise<void> {
  const db = await getDb();
  await db.insert(opsEvents).values(event);
}

export async function listRecentOpsEvents(params?: {
  route?: string;
  level?: OpsEvent["level"];
  limit?: number;
}): Promise<OpsEvent[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(opsEvents)
    .where(
      and(
        params?.route ? eq(opsEvents.route, params.route) : undefined,
        params?.level ? eq(opsEvents.level, params.level) : undefined,
      ),
    )
    .orderBy(desc(opsEvents.createdAt))
    .limit(clamp(params?.limit ?? 100, 500));
  return rows.map(defined);
}

export async function saveIdempotencyRecord(record: IdempotencyRecord): Promise<void> {
  const db = await getDb();
  await db
    .insert(idempotencyKeys)
    .values(record)
    .onConflictDoUpdate({
      target: [idempotencyKeys.route, idempotencyKeys.key, idempotencyKeys.userId],
      set: incoming(idempotencyKeys),
    });
}

export async function getIdempotencyRecord(
  route: string,
  key: string,
  userId: string,
): Promise<IdempotencyRecord | undefined> {
  const db = await getDb();
  const [row] = await db
    .select()
    .from(idempotencyKeys)
    .where(and(eq(idempotencyKeys.route, route), eq(idempotencyKeys.key, key), eq(idempotencyKeys.userId, userId)));
  if (!row || row.expiresAt < now()) return undefined;
  return row;
}
