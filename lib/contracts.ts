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
  aiCreditsUsedThisMonth: number;
  periodKey: string;
}

export interface AISuiteResult {
  scanId: string;
  aeoScore: number;
  geoScore: number;
  pseoScore: number;
  aiVisibilityScore: number;
  recommendations: string[];
  citationsLikelihood: "LOW" | "MEDIUM" | "HIGH";
  model: string;
  generatedAt: number;
}

export type AiPreferenceProvider = "system" | "openai" | "openrouter";

export interface UserAiPreferences {
  provider: AiPreferenceProvider;
  model?: string;
}

export interface UserProfile {
  id: string;
  email?: string;
  name?: string;
  locale: string;
  plan: PlanTier;
  aiPreferences: UserAiPreferences;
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
  format: "md" | "json" | "pdf";
  r2Key?: string;
  body?: string;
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

export interface ScanCheckRecord {
  scanId: string;
  userId: string;
  key: string;
  category: CheckCategory;
  severity: Severity;
  scoreImpact: number;
  title: string;
  recommendation: string;
  description: string;
  evidence?: string[];
  createdAt: number;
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

export type AsyncJobType = "SCAN" | "BULK_SCAN" | "COMPARE" | "AI_SUITE";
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
