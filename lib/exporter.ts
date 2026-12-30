import { randomUUID } from "node:crypto";
import type { AuditReport, ExportArtifact } from "@/lib/contracts";
import { now } from "@/lib/core/time";
import { files } from "@/lib/files";
import { saveExport } from "@/lib/store";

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

export async function createReportExport(report: AuditReport, format: ExportArtifact["format"]): Promise<ExportArtifact> {
  const body = format === "json" ? JSON.stringify(report, null, 2) : reportToMarkdown(report);

  const id = randomUUID();
  const artifact: ExportArtifact = {
    id,
    userId: report.userId,
    scanId: report.scanId,
    format,
    r2Key: `exports/${id}.${format}`,
    expiresAt: now() + 1000 * 60 * 60 * 24,
    createdAt: now(),
  };

  await files().put(artifact.r2Key, body);
  await saveExport(artifact);
  return artifact;
}
