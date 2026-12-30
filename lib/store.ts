import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, getTableColumns, inArray, isNotNull, lt, lte, or, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type {
  AISuiteResult,
  AsyncJobRecord,
  AuditReport,
  Brand,
  BulkJobRecord,
  CompareJobRecord,
  ExportArtifact,
  IdempotencyRecord,
  OpsEvent,
  Project,
  RateLimitAuditEvent,
  ShareTokenRecord,
  SiteAudit,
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
  authUser,
  authVerification,
  bulkJobs,
  compareJobs,
  exportArtifacts,
  idempotencyKeys,
  opsEvents,
  projects,
  rateLimitEvents,
  rateLimits,
  scans,
  shareTokens,
  siteAudits,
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
  const { aiProvider, aiModel, brandName, brandColor, brandLogoType, ...user } = defined(row);
  return {
    ...user,
    aiPreferences: normalizeUserAiPreferences({ provider: aiProvider, model: aiModel }),
    brand: { name: brandName, color: brandColor, logoType: brandLogoType },
  };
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

export async function updateUserBrand(userId: string, brand: Brand): Promise<UserProfile> {
  return updateUser(userId, { brandName: brand.name ?? null, brandColor: brand.color ?? null, brandLogoType: brand.logoType ?? null });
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

const USAGE_COLUMN = { scan: "scans", bulk: "bulkRuns", ai: "aiCredits", site: "siteAudits" } as const;
const PLAN_LIMIT_KEY = { scan: "scansPerMonth", bulk: "bulkRunsPerMonth", ai: "aiCreditsPerMonth", site: "siteAuditsPerMonth" } as const;

function toUsageState(user: UserProfile, periodKey: string, row?: typeof usageCounters.$inferSelect): UsageState {
  return {
    userId: user.id,
    tier: user.plan,
    scansUsedThisMonth: row?.scans ?? 0,
    bulkRunsUsedThisMonth: row?.bulkRuns ?? 0,
    aiCreditsUsedThisMonth: row?.aiCredits ?? 0,
    siteAuditsUsedThisMonth: row?.siteAudits ?? 0,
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

// Failed audits hold whatever was typed. Very long addresses don't fit in an index.
const historyColumns = ({ status, normalizedUrl, overallScore }: AuditReport) =>
  status !== "FAILED" && normalizedUrl.length <= 2_000 ? { url: normalizedUrl, score: overallScore } : {};

export async function saveScan(report: AuditReport): Promise<void> {
  const db = await getDb();
  await db
    .insert(scans)
    .values({ id: report.scanId, userId: report.userId, completedAt: report.completedAt, report, ...historyColumns(report) });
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

export type HistoryPoint = { id: string; score: number; completedAt: number };

/** A page's last 20 scores, oldest first. */
export async function listPageHistory(userId: string, url: string): Promise<HistoryPoint[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: scans.id, score: scans.score, completedAt: scans.completedAt })
    .from(scans)
    .where(and(eq(scans.userId, userId), eq(scans.url, url), isNotNull(scans.score)))
    .orderBy(desc(scans.completedAt))
    .limit(20);
  return rows.map((row) => ({ ...row, score: row.score! })).reverse();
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

/** The confirmed address of an account. Visitors have none. */
export async function getEmail(userId: string): Promise<string | undefined> {
  const db = await getDb();
  const [row] = await db.select({ email: authUser.email }).from(authUser).where(eq(authUser.id, userId));
  return row?.email;
}

/** Says why when the plan has no room or the site is already there. */
export async function createProject(userId: string, url: string): Promise<{ project: Project } | { error: string }> {
  const db = await getDb();
  const { plan } = await getOrCreateUser(userId);
  const limits = PLAN_LIMITS[plan];
  // ponytail: two requests at the same instant can go one over; lock the user row if that ever matters
  const [{ total }] = await db.select({ total: count() }).from(projects).where(eq(projects.userId, userId));
  if (total >= limits.projects) return { error: `Your plan covers ${limits.projects} ${limits.projects === 1 ? "project" : "projects"}. Delete one or change your plan.` };
  const timestamp = now();
  const [row] = await db
    .insert(projects)
    .values({ id: randomUUID(), userId, url, weekly: limits.paidExtras, nextCheckAt: timestamp + WEEK_MS, createdAt: timestamp })
    .onConflictDoNothing()
    .returning();
  return row ? { project: defined(row) } : { error: "You already have a project for this site." };
}

const WEEK_MS = 7 * 24 * 60 * 60_000;

export async function getProject(projectId: string): Promise<Project | undefined> {
  const db = await getDb();
  const [row] = await db.select().from(projects).where(eq(projects.id, projectId));
  return row && defined(row);
}

export async function updateProject(projectId: string, values: Partial<Pick<Project, "weekly" | "nextCheckAt" | "jobId" | "aiAnswers">>): Promise<void> {
  const db = await getDb();
  await db.update(projects).set(values).where(eq(projects.id, projectId));
}

export async function deleteProject(projectId: string): Promise<void> {
  const db = await getDb();
  await db.delete(projects).where(eq(projects.id, projectId));
}

/** A user's projects with their latest score. */
export async function listProjects(userId: string): Promise<(Project & { latest?: HistoryPoint })[]> {
  const db = await getDb();
  const rows = await db.select().from(projects).where(eq(projects.userId, userId)).orderBy(asc(projects.createdAt));
  const latest = await db
    .selectDistinctOn([siteAudits.projectId], { projectId: siteAudits.projectId, id: siteAudits.id, score: siteAudits.score, completedAt: siteAudits.completedAt })
    .from(siteAudits)
    .innerJoin(projects, eq(projects.id, siteAudits.projectId))
    .where(eq(projects.userId, userId))
    .orderBy(siteAudits.projectId, desc(siteAudits.completedAt));
  return rows.map((row) => ({ ...defined(row), latest: latest.find(({ projectId }) => projectId === row.id) }));
}

/** Takes the projects whose weekly check is due and moves them to next week, so no check is queued twice. */
export async function claimDueProjects(): Promise<Project[]> {
  const db = await getDb();
  const timestamp = now();
  const paying = (Object.keys(PLAN_LIMITS) as UserProfile["plan"][]).filter((plan) => PLAN_LIMITS[plan].paidExtras);
  const due = db
    .select({ id: projects.id })
    .from(projects)
    .innerJoin(users, eq(users.id, projects.userId))
    .where(and(projects.weekly, lte(projects.nextCheckAt, timestamp), inArray(users.plan, paying)))
    .orderBy(asc(projects.nextCheckAt))
    .limit(50)
    .for("update", { of: projects, skipLocked: true });
  const rows = await db.update(projects).set({ nextCheckAt: timestamp + WEEK_MS }).where(inArray(projects.id, due)).returning();
  return rows.map(defined);
}

export async function saveSiteAudit(audit: SiteAudit): Promise<void> {
  const db = await getDb();
  await db.insert(siteAudits).values(audit).onConflictDoNothing();
}

/** The latest site audits, newest first. */
export async function listSiteAudits(projectId: string, limit: number): Promise<SiteAudit[]> {
  const db = await getDb();
  return db.select().from(siteAudits).where(eq(siteAudits.projectId, projectId)).orderBy(desc(siteAudits.completedAt)).limit(limit);
}

/** Up to half a year of weekly scores, oldest first. */
export async function listSiteHistory(projectId: string): Promise<HistoryPoint[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: siteAudits.id, score: siteAudits.score, completedAt: siteAudits.completedAt })
    .from(siteAudits)
    .where(eq(siteAudits.projectId, projectId))
    .orderBy(desc(siteAudits.completedAt))
    .limit(26);
  return rows.reverse();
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
