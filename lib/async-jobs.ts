import { randomUUID } from "node:crypto";
import type { AsyncJobRecord, AsyncJobType, AuditReport } from "@/lib/contracts";
import { cloudflare } from "@/lib/cloudflare";
import { now, periodKeyFromDate } from "@/lib/core/time";
import { generateAiSuite } from "@/lib/ai/engine";
import { runAudit } from "@/lib/seo/engine";
import { recordOpsEvent } from "@/lib/observability";
import {
  claimAsyncJob,
  getOrCreateUser,
  getScan,
  refundUsage,
  saveAiResult,
  saveAsyncJob,
  saveBulkJob,
  saveCompareJob,
  saveScan,
} from "@/lib/store";
import type { UsageFeature } from "@/lib/usage";

type ScanPayload = { url: string };
type BulkPayload = { urls: string[] };
type ComparePayload = { urls: string[] };
type AiPayload = { scanId: string };

type EnqueueOptions = {
  userId: string;
  type: AsyncJobType;
  payload: ScanPayload | BulkPayload | ComparePayload | AiPayload;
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

function normalizeCompareResult(reports: AuditReport[]) {
  const sorted = [...reports].sort((a, b) => b.overallScore - a.overallScore);
  return {
    winner: sorted[0]
      ? {
          scanId: sorted[0].scanId,
          url: sorted[0].normalizedUrl,
          score: sorted[0].overallScore,
        }
      : null,
    comparisons: reports.map((report) => ({
      scanId: report.scanId,
      url: report.normalizedUrl,
      score: report.overallScore,
      critical: report.summary.critical,
      warnings: report.summary.warnings,
    })),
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
}

async function executeAsyncJob(job: AsyncJobRecord): Promise<unknown> {
  if (job.type === "SCAN") {
    const payload = parsePayload<ScanPayload>(job.payloadJson);
    const report = await runAudit(payload.url, job.userId);
    await saveScan(report);
    return { scanId: report.scanId, status: report.status };
  }

  if (job.type === "BULK_SCAN") {
    const payload = parsePayload<BulkPayload>(job.payloadJson);
    const settled = await Promise.allSettled(payload.urls.map((url) => runAudit(url, job.userId)));
    const reports = settled
      .filter((result): result is PromiseFulfilledResult<AuditReport> => result.status === "fulfilled")
      .map((result) => result.value);
    const failedUrls = settled
      .map((result, index) => ({ result, url: payload.urls[index] }))
      .filter((item) => item.result.status === "rejected")
      .map((item) => item.url);

    for (const report of reports) {
      await saveScan(report);
    }

    const bulkStatus = failedUrls.length === 0 ? "COMPLETED" : reports.length > 0 ? "PARTIAL" : "FAILED";
    await saveBulkJob({
      id: job.id,
      userId: job.userId,
      urls: payload.urls,
      scanIds: reports.map((report) => report.scanId),
      status: bulkStatus,
      createdAt: now(),
      updatedAt: now(),
      summary: {
        total: payload.urls.length,
        completed: reports.length,
        failed: failedUrls.length,
        partial: reports.filter((report) => report.status === "PARTIAL").length,
      },
    });

    return {
      jobId: job.id,
      status: bulkStatus,
      failedUrls,
      reports: reports.map((report) => ({
        scanId: report.scanId,
        url: report.normalizedUrl,
        overallScore: report.overallScore,
        status: report.status,
        summary: report.summary,
      })),
    };
  }

  if (job.type === "COMPARE") {
    const payload = parsePayload<ComparePayload>(job.payloadJson);
    const settled = await Promise.allSettled(payload.urls.map((url) => runAudit(url, job.userId)));
    const reports = settled
      .filter((result): result is PromiseFulfilledResult<AuditReport> => result.status === "fulfilled")
      .map((result) => result.value);
    const failedUrls = settled
      .map((result, index) => ({ result, url: payload.urls[index] }))
      .filter((item) => item.result.status === "rejected")
      .map((item) => item.url);

    if (reports.length < 2) {
      throw new Error("Unable to compare because fewer than 2 URLs were successfully scanned.");
    }

    for (const report of reports) {
      await saveScan(report);
    }

    const sorted = [...reports].sort((a, b) => b.overallScore - a.overallScore);
    const compareStatus = failedUrls.length === 0 ? "COMPLETED" : "PARTIAL";
    await saveCompareJob({
      id: job.id,
      userId: job.userId,
      urls: payload.urls,
      scanIds: reports.map((report) => report.scanId),
      status: compareStatus,
      winnerScanId: sorted[0]?.scanId,
      createdAt: now(),
      updatedAt: now(),
    });

    return {
      jobId: job.id,
      status: compareStatus,
      failedUrls,
      ...normalizeCompareResult(reports),
    };
  }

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

const FEATURE: Partial<Record<AsyncJobType, UsageFeature>> = { SCAN: "scan", BULK_SCAN: "bulk", AI_SUITE: "ai" };

/** The use was counted when the job was created. */
async function refundJob(job: AsyncJobRecord): Promise<void> {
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
