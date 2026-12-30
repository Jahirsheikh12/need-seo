import { randomUUID } from "node:crypto";
import type { AsyncJobRecord, AsyncJobType, Project, SiteAudit } from "@/lib/contracts";
import { cloudflare } from "@/lib/cloudflare";
import { now, periodKeyFromDate } from "@/lib/core/time";
import { generateAiSuite } from "@/lib/ai/engine";
import { runAudit } from "@/lib/seo/engine";
import { COMPARE_FAILED, runBulk, runCompare } from "@/lib/page-runs";
import { recordOpsEvent } from "@/lib/observability";
import {
  claimAsyncJob,
  claimDueProjects,
  getOrCreateUser,
  getProject,
  getScan,
  listSiteAudits,
  refundUsage,
  saveAiResult,
  saveAsyncJob,
  saveScan,
  saveSiteAudit,
  updateProject,
} from "@/lib/store";
import { PLAN_LIMITS } from "@/lib/plans";
import { auditSite } from "@/lib/seo/site";
import { sendSiteAlert } from "@/lib/site-alerts";
import type { UsageFeature } from "@/lib/usage";

type ScanPayload = { url: string };
type BulkPayload = { urls: string[] };
type ComparePayload = { urls: string[] };
type AiPayload = { scanId: string };
type SitePayload = { projectId: string; weekly: boolean };

type EnqueueOptions = {
  userId: string;
  type: AsyncJobType;
  payload: ScanPayload | BulkPayload | ComparePayload | AiPayload | SitePayload;
  maxAttempts?: number;
};

function parsePayload<T>(payloadJson: string): T {
  return JSON.parse(payloadJson) as T;
}

export function createAsyncJob(options: EnqueueOptions): AsyncJobRecord {
  const timestamp = now();
  return {
    id: randomUUID(),
    userId: options.userId,
    type: options.type,
    status: "QUEUED",
    payloadJson: JSON.stringify(options.payload),
    attempts: 0,
    maxAttempts: options.maxAttempts ?? 3,
    nextRunAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

/** Asks Cloudflare to start a job. If that fails, the timed run picks the job up within 5 minutes. */
async function wakeWorker(jobId: string, delaySeconds = 0): Promise<void> {
  try {
    await cloudflare()?.env.JOBS?.send({ jobId }, { delaySeconds });
  } catch (error) {
    console.error("Couldn't queue a job:", error);
  }
}

export async function enqueueAsyncJob(job: AsyncJobRecord): Promise<void> {
  await saveAsyncJob(job);
  await wakeWorker(job.id);
  // `next dev` has no queue consumer. The delay leaves tests time to run the job themselves.
  if (process.env.NODE_ENV === "development") setTimeout(() => void runNextJob("dev", job.id).catch(console.error), 3_000);
}

export async function enqueueSiteAudit(project: Project, weekly = false): Promise<void> {
  const job = createAsyncJob({ userId: project.userId, type: "SITE_AUDIT", payload: { projectId: project.id, weekly } });
  await enqueueAsyncJob(job);
  await updateProject(project.id, { jobId: job.id });
}

/** Starts the weekly checks that are due. */
export async function enqueueDueProjects(): Promise<number> {
  const due = await claimDueProjects();
  for (const project of due) {
    try {
      await enqueueSiteAudit(project, true);
    } catch (error) {
      console.error("Couldn't start a weekly check:", error);
      await updateProject(project.id, { nextCheckAt: now() });
    }
  }
  return due.length;
}

async function runSiteAudit(job: AsyncJobRecord): Promise<unknown> {
  const { projectId, weekly } = parsePayload<SitePayload>(job.payloadJson);
  const project = await getProject(projectId);
  if (!project) return { status: "DELETED" };

  const { plan } = await getOrCreateUser(project.userId);
  const [before] = await listSiteAudits(projectId, 1);
  const audit: SiteAudit = { id: job.id, projectId, completedAt: 0, ...(await auditSite(project.url, PLAN_LIMITS[plan].siteMaxPages)) };
  audit.completedAt = now();
  await saveSiteAudit(audit);

  if (weekly && before) {
    try {
      await sendSiteAlert(project, before, audit);
    } catch (error) {
      // The audit is saved; running it again wouldn't help the email
      await recordOpsEvent({ route: "site-audit", event: "alert_failed", level: "error", userId: project.userId, metadata: { projectId, message: String(error) } });
    }
  }
  return { projectId, score: audit.score };
}

async function executeAsyncJob(job: AsyncJobRecord): Promise<unknown> {
  if (job.type === "SCAN") {
    const payload = parsePayload<ScanPayload>(job.payloadJson);
    const report = await runAudit(payload.url, job.userId);
    await saveScan(report);
    return { scanId: report.scanId, status: report.status };
  }

  if (job.type === "BULK_SCAN") return runBulk(job.id, job.userId, parsePayload<BulkPayload>(job.payloadJson).urls);

  if (job.type === "COMPARE") {
    const result = await runCompare(job.id, job.userId, parsePayload<ComparePayload>(job.payloadJson).urls);
    if (result.status === "FAILED") throw new Error(COMPARE_FAILED);
    return result;
  }

  if (job.type === "SITE_AUDIT") return runSiteAudit(job);

  const payload = parsePayload<AiPayload>(job.payloadJson);
  const scan = await getScan(payload.scanId);
  if (!scan) {
    throw new Error("Scan not found");
  }

  const user = await getOrCreateUser(job.userId);
  const result = await generateAiSuite(scan, user.aiPreferences);
  await saveAiResult(result, job.userId);
  return { result, cached: false };
}

export function nextRetryTime(attempts: number): number {
  const backoffMs = Math.min(2 ** Math.max(attempts, 0) * 2_000, 5 * 60_000);
  return now() + backoffMs;
}

const FEATURE: Partial<Record<AsyncJobType, UsageFeature>> = { SCAN: "scan", BULK_SCAN: "bulk", AI_SUITE: "ai", SITE_AUDIT: "site" };

/** The use was counted when the job was created. Weekly checks are free. */
async function refundJob(job: AsyncJobRecord): Promise<void> {
  if (job.type === "SITE_AUDIT" && parsePayload<SitePayload>(job.payloadJson).weekly) return;
  const feature = FEATURE[job.type];
  if (feature) await refundUsage(job.userId, feature, periodKeyFromDate(new Date(job.createdAt)));
}

/** Runs one job that is due, or the given one. Returns how it ended, or undefined when there was none. */
export async function runNextJob(route: string, jobId?: string): Promise<"completed" | "retried" | "failed" | undefined> {
  const job = await claimAsyncJob(jobId);
  if (!job) return undefined;

  const metadata = { jobId: job.id, type: job.type, attempt: job.attempts };
  await recordOpsEvent({ route, event: "job_started", metadata });
  try {
    if (job.attempts > job.maxAttempts) throw new Error("The job kept stopping before it finished.");
    const output = await executeAsyncJob(job);
    await saveAsyncJob({
      ...job,
      status: "COMPLETED",
      outputJson: JSON.stringify(output),
      completedAt: now(),
      updatedAt: now(),
      nextRunAt: now(),
    });
    // The job ran, but the site couldn't be audited
    if ((output as { status?: string }).status === "FAILED") await refundJob(job);
    await recordOpsEvent({ route, event: "job_completed", metadata });
    return "completed";
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown job error";
    const retry = job.attempts < job.maxAttempts;
    const nextRunAt = retry ? nextRetryTime(job.attempts) : now();
    await saveAsyncJob({
      ...job,
      status: retry ? "RETRY" : "FAILED",
      nextRunAt,
      lastError: message,
      updatedAt: now(),
      completedAt: retry ? undefined : now(),
    });
    if (retry) await wakeWorker(job.id, Math.ceil((nextRunAt - now()) / 1000) + 1);
    else await refundJob(job);
    await recordOpsEvent({
      route,
      event: retry ? "job_retry_scheduled" : "job_failed",
      level: retry ? "warn" : "error",
      metadata: { ...metadata, maxAttempts: job.maxAttempts, message },
    });
    return retry ? "retried" : "failed";
  }
}
