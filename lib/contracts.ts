export type PlanTier = "FREE" | "PRO" | "AI";
export type ScanStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "PARTIAL" | "FAILED";
export type Severity = "CRITICAL" | "WARNING" | "GOOD";

export type CheckCategory =
  | "meta"
  | "content"
  | "technical"
  | "performance"
  | "accessibility"
  | "social";

export interface CheckResult {
  key: string;
  category: CheckCategory;
  severity: Severity;
  scoreImpact: number;
  title: string;
  description: string;
  recommendation: string;
  evidence?: string[];
}

export interface AuditSummary {
  critical: number;
  warnings: number;
  passed: number;
}

export interface AuditReport {
  scanId: string;
  userId: string;
  url: string;
  normalizedUrl: string;
  overallScore: number;
  completedAt: number;
  status: ScanStatus;
  checks: CheckResult[];
  categoryScores: Record<CheckCategory, number>;
  summary: AuditSummary;
  crawlMeta: {
    responseMs: number;
    statusCode: number;
    contentType: string;
  };
}

export interface UsageState {
  userId: string;
  tier: PlanTier;
  scansUsedThisMonth: number;
  bulkRunsUsedThisMonth: number;
  siteAuditsUsedThisMonth: number;
  aiCreditsUsedThisMonth: number;
  periodKey: string;
}

/** Text the AI wrote for a page, ready to paste. */
export interface PageFixes {
  title: string;
  description: string;
  heading: string;
  faq: { question: string; answer: string }[];
  schemaType: "WebPage" | "Article" | "Organization" | "LocalBusiness" | "SoftwareApplication";
}

export interface AISuiteResult {
  scanId: string;
  aeoScore: number;
  geoScore: number;
  pseoScore: number;
  aiVisibilityScore: number;
  recommendations: string[];
  /** Missing on scores saved before the AI wrote fixes. */
  fixes?: PageFixes;
  citationsLikelihood: "LOW" | "MEDIUM" | "HIGH";
  model: string;
  generatedAt: number;
}

export type AiPreferenceProvider = "system" | "openai" | "openrouter";

export interface UserAiPreferences {
  provider: AiPreferenceProvider;
  model?: string;
}

/** Shown on printed and shared reports. */
export interface Brand {
  name?: string;
  color?: string;
  /** Media type of the logo stored in the bucket. */
  logoType?: "image/png" | "image/jpeg";
}

export interface UserProfile {
  id: string;
  email?: string;
  name?: string;
  locale: string;
  plan: PlanTier;
  aiPreferences: UserAiPreferences;
  brand: Brand;
  createdAt: number;
  updatedAt: number;
}

export interface SubscriptionRecord {
  userId: string;
  provider: "dodo";
  customerId: string;
  subscriptionId: string;
  status: "active" | "trialing" | "past_due" | "canceled" | "incomplete";
  plan: PlanTier;
  currentPeriodStart: number;
  currentPeriodEnd: number;
  updatedAt: number;
}

export interface ExportArtifact {
  id: string;
  userId: string;
  scanId: string;
  format: "md" | "json";
  r2Key: string;
  expiresAt: number;
  createdAt: number;
}

export interface ShareTokenRecord {
  token: string;
  scanId: string;
  userId: string;
  createdAt: number;
  expiresAt?: number;
}

export interface WebhookAuditEvent {
  id: string;
  provider: "dodo";
  eventType: string;
  rawPayload: string;
  signatureValid: boolean;
  processed: boolean;
  createdAt: number;
  error?: string;
}

export interface RateLimitAuditEvent {
  id: string;
  route: string;
  key: string;
  reason: string;
  blocked: boolean;
  createdAt: number;
  retryAfterSeconds?: number;
  ip?: string;
  userId?: string;
  userAgent?: string;
}

export interface BulkJobRecord {
  id: string;
  userId: string;
  urls: string[];
  scanIds: string[];
  status: "COMPLETED" | "FAILED" | "PARTIAL";
  createdAt: number;
  updatedAt: number;
  summary: {
    total: number;
    completed: number;
    failed: number;
    partial: number;
  };
}

export interface CompareJobRecord {
  id: string;
  userId: string;
  urls: string[];
  scanIds: string[];
  status: "COMPLETED" | "FAILED" | "PARTIAL";
  createdAt: number;
  updatedAt: number;
  winnerScanId?: string;
}

export interface IdempotencyRecord {
  route: string;
  key: string;
  userId: string;
  payloadHash: string;
  statusCode: number;
  responseJson: string;
  createdAt: number;
  expiresAt: number;
}

export interface OpsEvent {
  id: string;
  route: string;
  event: string;
  level: "info" | "warn" | "error";
  userId?: string;
  metadataJson?: string;
  createdAt: number;
}

export type AsyncJobType = "SCAN" | "BULK_SCAN" | "COMPARE" | "AI_SUITE" | "SITE_AUDIT";
export type AsyncJobStatus = "QUEUED" | "RUNNING" | "RETRY" | "COMPLETED" | "FAILED";

export interface AsyncJobRecord {
  id: string;
  userId: string;
  type: AsyncJobType;
  status: AsyncJobStatus;
  payloadJson: string;
  outputJson?: string;
  attempts: number;
  maxAttempts: number;
  nextRunAt: number;
  lastError?: string;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
}

export interface SitePage {
  url: string;
  status: number;
  /** Missing when the page couldn't be read. */
  score?: number;
  title: string;
  description: string;
  noindex: boolean;
  /** Keys of the critical checks this page failed. */
  critical: string[];
  linksIn: number;
}

export interface SiteReport {
  url: string;
  pages: SitePage[];
  broken: { url: string; status: number; from: string[] }[];
  duplicateTitles: { text: string; urls: string[] }[];
  duplicateDescriptions: { text: string; urls: string[] }[];
  /** In the sitemap, but no page we read links to them. Empty when the audit stopped early. */
  orphans: string[];
  /** In the sitemap, but hidden from search. */
  hiddenInSitemap: string[];
  /** Pages found but not read, because of the plan's limit or the time limit. */
  unread: number;
}

export interface SiteAudit {
  id: string;
  projectId: string;
  score: number;
  completedAt: number;
  report: SiteReport;
}

export interface AiAnswerCheck {
  brand: string;
  model: string;
  checkedAt: number;
  answers: { question: string; answer: string; mentioned: boolean; cited: boolean; sources: string[] }[];
}

export interface Project {
  id: string;
  userId: string;
  url: string;
  weekly: boolean;
  nextCheckAt: number;
  jobId?: string;
  aiAnswers?: AiAnswerCheck;
  createdAt: number;
}
