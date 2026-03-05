import { randomUUID } from "node:crypto";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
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

function wrapText(text: string, maxChars = 95): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function reportToPdfBytes(report: AuditReport): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  let page = pdfDoc.addPage([612, 792]);
  let y = 760;
  const margin = 40;
  const lineHeight = 14;

  const addPage = () => {
    page = pdfDoc.addPage([612, 792]);
    y = 760;
  };

  const drawLine = (text: string, opts?: { size?: number; bold?: boolean }) => {
    const size = opts?.size ?? 11;
    if (y < 50) addPage();
    page.drawText(text, {
      x: margin,
      y,
      size,
      font: opts?.bold ? boldFont : font,
      color: rgb(0.12, 0.16, 0.24),
    });
    y -= lineHeight + (opts?.size ? Math.max(opts.size - 11, 0) : 0);
  };

  drawLine("SEO Audit Report", { size: 18, bold: true });
  drawLine(`URL: ${report.normalizedUrl}`);
  drawLine(`Score: ${report.overallScore}/100`);
  drawLine(`Critical: ${report.summary.critical}  Warnings: ${report.summary.warnings}  Passed: ${report.summary.passed}`);
  y -= 6;
  drawLine("Checks", { size: 14, bold: true });

  for (const check of report.checks) {
    y -= 4;
    drawLine(`${check.title} (${check.severity})`, { bold: true });
    drawLine(`Category: ${check.category}  Impact: ${check.scoreImpact}`);
    for (const line of wrapText(`Recommendation: ${check.recommendation}`)) {
      drawLine(line);
    }
    if (check.evidence?.length) {
      for (const line of wrapText(`Evidence: ${check.evidence.join(" | ")}`)) {
        drawLine(line);
      }
    }
  }

  return await pdfDoc.save();
}

export async function createReportExport(report: AuditReport, format: "md" | "json" | "pdf"): Promise<ExportArtifact> {
  const id = randomUUID();
  let body: string;
  let bodyForStorage: string | Uint8Array;
  let contentType: string;

  if (format === "json") {
    body = JSON.stringify(report, null, 2);
    bodyForStorage = body;
    contentType = "application/json";
  } else if (format === "pdf") {
    const pdfBytes = await reportToPdfBytes(report);
    body = Buffer.from(pdfBytes).toString("base64");
    bodyForStorage = pdfBytes;
    contentType = "application/pdf";
  } else {
    body = reportToMarkdown(report);
    bodyForStorage = body;
    contentType = "text/markdown";
  }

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
    const uploaded = await putObject(key, bodyForStorage, contentType);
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
