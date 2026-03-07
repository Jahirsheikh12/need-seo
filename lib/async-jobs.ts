import { randomUUID } from "node:crypto";
import type { AsyncJobRecord, AsyncJobType, AuditReport } from "@/lib/contracts";
import { now } from "@/lib/core/time";
import { generateAiSuite } from "@/lib/ai/engine";
import { runAudit } from "@/lib/seo/engine";
import { saveBulkJob, saveCompareJob, saveScan, getScan, saveAiResult, getOrCreateUser } from "@/lib/store";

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

export async function executeAsyncJob(job: AsyncJobRecord): Promise<unknown> {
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
