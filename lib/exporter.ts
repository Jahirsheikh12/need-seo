import { randomUUID } from "node:crypto";
import type { AuditReport, ExportArtifact } from "@/lib/contracts";
import { now } from "@/lib/core/time";
import { saveExport } from "@/lib/store";
import { putObject } from "@/lib/storage/r2";

export function reportToMarkdown(report: AuditReport): string {
  const lines: string[] = [];
  lines.push(`# SEO Audit Report`);
  lines.push("");
  lines.push(`- URL: ${report.normalizedUrl}`);
  lines.push(`- Score: ${report.overallScore}/100`);
  lines.push(`- Critical: ${report.summary.critical}`);
  lines.push(`- Warnings: ${report.summary.warnings}`);
  lines.push(`- Passed: ${report.summary.passed}`);
  lines.push("");
  lines.push("## Checks");
  lines.push("");

  for (const check of report.checks) {
    lines.push(`### ${check.title}`);
    lines.push(`- Severity: ${check.severity}`);
    lines.push(`- Category: ${check.category}`);
    lines.push(`- Impact: ${check.scoreImpact}`);
    lines.push(`- Details: ${check.description}`);
    lines.push(`- Recommendation: ${check.recommendation}`);
    if (check.evidence?.length) {
      lines.push(`- Evidence: ${check.evidence.join(" | ")}`);
    }
    lines.push("");
  }

  return lines.join("\n");
}

export async function createReportExport(report: AuditReport, format: "md" | "json"): Promise<ExportArtifact> {
  const id = randomUUID();
  const body = format === "json" ? JSON.stringify(report, null, 2) : reportToMarkdown(report);
  const artifact: ExportArtifact = {
    id,
    userId: report.userId,
    scanId: report.scanId,
    format,
    body,
    expiresAt: now() + 1000 * 60 * 60 * 24,
    createdAt: now(),
  };

  const key = `exports/${report.userId}/${id}.${format}`;
  try {
    const uploaded = await putObject(key, body, format === "json" ? "application/json" : "text/markdown");
    if (uploaded) {
      artifact.r2Key = key;
      delete artifact.body;
    }
  } catch {
    // Keep fallback body in memory when R2 is unavailable.
  }

  await saveExport(artifact);
  return artifact;
}
