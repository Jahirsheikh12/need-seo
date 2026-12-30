import { sql } from "drizzle-orm";
import { bigint, boolean, customType, index, integer, json, pgTable, primaryKey, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type {
  AiAnswerCheck,
  AiPreferenceProvider,
  AISuiteResult,
  AsyncJobRecord,
  AuditReport,
  Brand,
  BulkJobRecord,
  CompareJobRecord,
  ExportArtifact,
  OpsEvent,
  PlanTier,
  SiteReport,
  SubscriptionRecord,
  WebhookAuditEvent,
} from "@/lib/contracts";

/** A real timestamp in the database, epoch milliseconds in the app. */
const ms = customType<{ data: number; driverData: string }>({
  dataType: () => "timestamp (3) with time zone",
  toDriver: (value) => new Date(value).toISOString(),
  fromDriver: (value) => new Date(value).getTime(),
});

// Reports use `json`, not `jsonb`: crawled text can contain \u0000, which jsonb rejects.

export const users = pgTable("users", {
  id: text().primaryKey(),
  email: text(),
  name: text(),
  locale: text().notNull().default("en-US"),
  plan: text().$type<PlanTier>().notNull().default("FREE"),
  aiProvider: text("ai_provider").$type<AiPreferenceProvider>().notNull().default("system"),
  aiModel: text("ai_model"),
  brandName: text("brand_name"),
  brandColor: text("brand_color"),
  brandLogoType: text("brand_logo_type").$type<Brand["logoType"]>(),
  createdAt: ms("created_at").notNull(),
  updatedAt: ms("updated_at").notNull(),
});

const ownerId = () =>
  text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

/** One row per user per month, so a new month starts at zero by itself. */
export const usageCounters = pgTable(
  "usage_counters",
  {
    userId: ownerId(),
    periodKey: text("period_key").notNull(),
    scans: integer().notNull().default(0),
    bulkRuns: integer("bulk_runs").notNull().default(0),
    aiCredits: integer("ai_credits").notNull().default(0),
    siteAudits: integer("site_audits").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.periodKey] })],
);

export const scans = pgTable(
  "scans",
  {
    id: text().primaryKey(),
    userId: ownerId(),
    completedAt: ms("completed_at").notNull(),
    report: json().$type<AuditReport>().notNull(),
    // Copied out of the report for a page's history. No score means the page couldn't be opened.
    url: text(),
    score: integer(),
  },
  (t) => [index("scans_user_idx").on(t.userId, t.completedAt), index("scans_page_idx").on(t.userId, t.url, t.completedAt)],
);

const scanId = () =>
  text("scan_id")
    .notNull()
    .references(() => scans.id, { onDelete: "cascade" });

export const aiResults = pgTable(
  "ai_results",
  {
    scanId: scanId().primaryKey(),
    userId: ownerId(),
    result: json().$type<AISuiteResult>().notNull(),
  },
  (t) => [index("ai_results_user_idx").on(t.userId)],
);

export const bulkJobs = pgTable(
  "bulk_jobs",
  {
    id: text().primaryKey(),
    userId: ownerId(),
    urls: json().$type<string[]>().notNull(),
    scanIds: json("scan_ids").$type<string[]>().notNull(),
    status: text().$type<BulkJobRecord["status"]>().notNull(),
    summary: json().$type<BulkJobRecord["summary"]>().notNull(),
    createdAt: ms("created_at").notNull(),
    updatedAt: ms("updated_at").notNull(),
  },
  (t) => [index("bulk_jobs_user_idx").on(t.userId, t.updatedAt)],
);

export const compareJobs = pgTable(
  "compare_jobs",
  {
    id: text().primaryKey(),
    userId: ownerId(),
    urls: json().$type<string[]>().notNull(),
    scanIds: json("scan_ids").$type<string[]>().notNull(),
    status: text().$type<CompareJobRecord["status"]>().notNull(),
    winnerScanId: text("winner_scan_id"),
    createdAt: ms("created_at").notNull(),
    updatedAt: ms("updated_at").notNull(),
  },
  (t) => [index("compare_jobs_user_idx").on(t.userId, t.updatedAt)],
);

export const asyncJobs = pgTable(
  "async_jobs",
  {
    id: text().primaryKey(),
    userId: ownerId(),
    type: text().$type<AsyncJobRecord["type"]>().notNull(),
    status: text().$type<AsyncJobRecord["status"]>().notNull(),
    payloadJson: text("payload_json").notNull(),
    outputJson: text("output_json"),
    attempts: integer().notNull(),
    maxAttempts: integer("max_attempts").notNull(),
    nextRunAt: ms("next_run_at").notNull(),
    lastError: text("last_error"),
    createdAt: ms("created_at").notNull(),
    updatedAt: ms("updated_at").notNull(),
    startedAt: ms("started_at"),
    completedAt: ms("completed_at"),
  },
  (t) => [
    index("async_jobs_user_idx").on(t.userId, t.updatedAt),
    index("async_jobs_ready_idx").on(t.status, t.nextRunAt),
    index("async_jobs_updated_idx").on(t.updatedAt),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: text().primaryKey(),
    userId: ownerId(),
    url: text().notNull(),
    weekly: boolean().notNull(),
    nextCheckAt: ms("next_check_at").notNull(),
    /** The latest audit job, to show whether one is running. */
    jobId: text("job_id"),
    aiAnswers: json("ai_answers").$type<AiAnswerCheck>(),
    createdAt: ms("created_at").notNull(),
  },
  (t) => [uniqueIndex("projects_user_url_idx").on(t.userId, t.url), index("projects_due_idx").on(t.nextCheckAt).where(sql`${t.weekly}`)],
);

export const siteAudits = pgTable(
  "site_audits",
  {
    /** The id of the job that made it, so a job that runs twice saves once. */
    id: text().primaryKey(),
    projectId: text("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
    score: integer().notNull(),
    completedAt: ms("completed_at").notNull(),
    report: json().$type<SiteReport>().notNull(),
  },
  (t) => [index("site_audits_project_idx").on(t.projectId, t.completedAt)],
);

export const shareTokens = pgTable(
  "share_tokens",
  {
    token: text().primaryKey(),
    scanId: scanId(),
    userId: ownerId(),
    createdAt: ms("created_at").notNull(),
    expiresAt: ms("expires_at"),
  },
  (t) => [index("share_tokens_scan_idx").on(t.scanId), index("share_tokens_user_idx").on(t.userId)],
);

export const exportArtifacts = pgTable(
  "exports",
  {
    id: text().primaryKey(),
    userId: ownerId(),
    scanId: scanId(),
    format: text().$type<ExportArtifact["format"]>().notNull(),
    r2Key: text("r2_key").notNull(),
    createdAt: ms("created_at").notNull(),
    expiresAt: ms("expires_at").notNull(),
  },
  (t) => [index("exports_scan_idx").on(t.scanId), index("exports_user_idx").on(t.userId)],
);

// Billing, audit and ops records outlive the user they mention, so they have no foreign keys.

export const subscriptions = pgTable(
  "subscriptions",
  {
    subscriptionId: text("subscription_id").primaryKey(),
    userId: text("user_id").notNull(),
    provider: text().$type<SubscriptionRecord["provider"]>().notNull(),
    customerId: text("customer_id").notNull(),
    status: text().$type<SubscriptionRecord["status"]>().notNull(),
    plan: text().$type<PlanTier>().notNull(),
    currentPeriodStart: ms("current_period_start").notNull(),
    currentPeriodEnd: ms("current_period_end").notNull(),
    updatedAt: ms("updated_at").notNull(),
  },
  (t) => [index("subscriptions_user_idx").on(t.userId, t.updatedAt)],
);

export const webhookEvents = pgTable("webhook_events", {
  id: text().primaryKey(),
  provider: text().$type<WebhookAuditEvent["provider"]>().notNull(),
  eventType: text("event_type").notNull(),
  rawPayload: text("raw_payload").notNull(),
  signatureValid: boolean("signature_valid").notNull(),
  processed: boolean().notNull(),
  error: text(),
  createdAt: ms("created_at").notNull(),
});

/** Requests counted per route and caller until `resetAt`. */
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  resetAt: ms("reset_at").notNull(),
});

export const rateLimitEvents = pgTable(
  "rate_limit_events",
  {
    id: text().primaryKey(),
    route: text().notNull(),
    key: text().notNull(),
    reason: text().notNull(),
    blocked: boolean().notNull(),
    retryAfterSeconds: integer("retry_after_seconds"),
    ip: text(),
    userId: text("user_id"),
    userAgent: text("user_agent"),
    createdAt: ms("created_at").notNull(),
  },
  (t) => [index("rate_limit_events_created_idx").on(t.createdAt)],
);

export const opsEvents = pgTable(
  "ops_events",
  {
    id: text().primaryKey(),
    route: text().notNull(),
    event: text().notNull(),
    level: text().$type<OpsEvent["level"]>().notNull(),
    userId: text("user_id"),
    metadataJson: text("metadata_json"),
    createdAt: ms("created_at").notNull(),
  },
  (t) => [index("ops_events_created_idx").on(t.createdAt)],
);

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    route: text().notNull(),
    key: text().notNull(),
    userId: text("user_id").notNull(),
    payloadHash: text("payload_hash").notNull(),
    statusCode: integer("status_code").notNull(),
    responseJson: text("response_json").notNull(),
    createdAt: ms("created_at").notNull(),
    expiresAt: ms("expires_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.route, t.key, t.userId] })],
);

// Better Auth's own tables. Field names must match its models.

const date = (name: string) => timestamp(name, { withTimezone: true });

export const authUser = pgTable("auth_user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text(),
  createdAt: date("created_at").notNull().defaultNow(),
  updatedAt: date("updated_at").notNull().defaultNow(),
});

const authUserId = () =>
  text("user_id")
    .notNull()
    .references(() => authUser.id, { onDelete: "cascade" });

export const authSession = pgTable(
  "auth_session",
  {
    id: text().primaryKey(),
    userId: authUserId(),
    token: text().notNull().unique(),
    expiresAt: date("expires_at").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: date("created_at").notNull().defaultNow(),
    updatedAt: date("updated_at").notNull().defaultNow(),
  },
  (t) => [index("auth_session_user_idx").on(t.userId)],
);

export const authAccount = pgTable(
  "auth_account",
  {
    id: text().primaryKey(),
    userId: authUserId(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: date("access_token_expires_at"),
    refreshTokenExpiresAt: date("refresh_token_expires_at"),
    scope: text(),
    password: text(),
    createdAt: date("created_at").notNull().defaultNow(),
    updatedAt: date("updated_at").notNull().defaultNow(),
  },
  (t) => [index("auth_account_user_idx").on(t.userId)],
);

export const authVerification = pgTable(
  "auth_verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: date("expires_at").notNull(),
    createdAt: date("created_at").notNull().defaultNow(),
    updatedAt: date("updated_at").notNull().defaultNow(),
  },
  (t) => [index("auth_verification_identifier_idx").on(t.identifier)],
);

export const authRateLimit = pgTable("auth_rate_limit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
});
