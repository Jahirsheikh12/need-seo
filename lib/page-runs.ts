import type { AuditReport } from "@/lib/contracts";
import { runAudit } from "@/lib/seo/engine";
import { saveBulkJob, saveCompareJob, saveScan } from "@/lib/store";

/** Audits and saves pages side by side. Pages that couldn't be opened are listed apart, not scored as zero. */
async function auditPages(userId: string, urls: string[]) {
  const all = await Promise.all(urls.map((url) => runAudit(url, userId)));
  const reports = all.filter(({ status }) => status !== "FAILED");
  for (const report of reports) await saveScan(report);
  const failedUrls = all.filter(({ status }) => status === "FAILED").map(({ url }) => url);
  return { reports, failedUrls };
}

export async function runBulk(id: string, userId: string, urls: string[]) {
  const { reports, failedUrls } = await auditPages(userId, urls);
  const status = failedUrls.length === 0 ? "COMPLETED" : reports.length ? "PARTIAL" : "FAILED";
  await saveBulkJob({
    id, userId, urls, status,
    scanIds: reports.map(({ scanId }) => scanId),
    createdAt: Date.now(),
    updatedAt: Date.now(),
    summary: { total: urls.length, completed: reports.length, failed: failedUrls.length, partial: 0 },
  });
  return {
    jobId: id,
    status,
    failedUrls,
    reports: reports.map(({ scanId, normalizedUrl, overallScore, status: pageStatus, summary }) => ({ scanId, url: normalizedUrl, overallScore, status: pageStatus, summary })),
  };
}

export const COMPARE_FAILED = "Fewer than two of these pages could be opened, so there is nothing to compare.";

export async function runCompare(id: string, userId: string, urls: string[]) {
  const { reports, failedUrls } = await auditPages(userId, urls);
  const best = reports.reduce<AuditReport | undefined>((top, report) => (!top || report.overallScore > top.overallScore ? report : top), undefined);
  const status = reports.length < 2 ? "FAILED" : failedUrls.length ? "PARTIAL" : "COMPLETED";
  await saveCompareJob({
    id, userId, urls, status,
    scanIds: reports.map(({ scanId }) => scanId),
    winnerScanId: status === "FAILED" ? undefined : best?.scanId,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
  return {
    jobId: id,
    status,
    failedUrls,
    winner: status !== "FAILED" && best ? { scanId: best.scanId, url: best.normalizedUrl, score: best.overallScore } : null,
    comparisons: reports.map(({ scanId, normalizedUrl, overallScore, summary }) => ({ scanId, url: normalizedUrl, score: overallScore, critical: summary.critical, warnings: summary.warnings })),
  };
}
