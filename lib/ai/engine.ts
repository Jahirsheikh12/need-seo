import OpenAI from "openai";
import { z } from "zod";
import type { AISuiteResult, AuditReport } from "@/lib/contracts";
import { env } from "@/lib/env";

const aiSchema = z.object({
  aeoScore: z.number().min(0).max(100),
  geoScore: z.number().min(0).max(100),
  pseoScore: z.number().min(0).max(100),
  aiVisibilityScore: z.number().min(0).max(100),
  citationsLikelihood: z.enum(["LOW", "MEDIUM", "HIGH"]),
  recommendations: z.array(z.string()).min(3).max(8),
});

function fallbackAi(report: AuditReport): AISuiteResult {
  const technicalScore = report.categoryScores.technical;
  const contentScore = report.categoryScores.content;
  const socialScore = report.categoryScores.social;
  const performanceScore = report.categoryScores.performance;

  const aeoScore = Math.round(contentScore * 0.5 + technicalScore * 0.5);
  const geoScore = Math.round(contentScore * 0.35 + technicalScore * 0.35 + socialScore * 0.3);
  const pseoScore = Math.round(technicalScore * 0.45 + contentScore * 0.35 + performanceScore * 0.2);
  const aiVisibilityScore = Math.round((aeoScore + geoScore + pseoScore) / 3);

  const recommendations = [
    "Expand question-answer formatted content blocks to improve answer-engine extraction.",
    "Strengthen structured data coverage for primary entities and frequently asked questions.",
    "Improve citation-worthiness by adding original data points and clear source attribution.",
    "Increase semantic internal linking between related topic clusters.",
  ];

  const citationsLikelihood = aiVisibilityScore >= 80 ? "HIGH" : aiVisibilityScore >= 55 ? "MEDIUM" : "LOW";

  return {
    scanId: report.scanId,
    aeoScore,
    geoScore,
    pseoScore,
    aiVisibilityScore,
    citationsLikelihood,
    recommendations,
    model: "heuristic-fallback",
    generatedAt: Date.now(),
  };
}

export async function generateAiSuite(report: AuditReport): Promise<AISuiteResult> {
  if (!env.openAiApiKey) {
    return fallbackAi(report);
  }

  try {
    const client = new OpenAI({ apiKey: env.openAiApiKey });
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: [
        {
          role: "system",
          content:
            "You are an SEO and AI search expert. Return strict JSON only. Score 0-100. Provide concise recommendations.",
        },
        {
          role: "user",
          content: JSON.stringify({
            normalizedUrl: report.normalizedUrl,
            overallScore: report.overallScore,
            summary: report.summary,
            categoryScores: report.categoryScores,
            topIssues: report.checks
              .filter((item) => item.severity !== "GOOD")
              .slice(0, 10)
              .map((item) => ({
                title: item.title,
                severity: item.severity,
                category: item.category,
                recommendation: item.recommendation,
              })),
          }),
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "ai_suite_result",
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              aeoScore: { type: "number", minimum: 0, maximum: 100 },
              geoScore: { type: "number", minimum: 0, maximum: 100 },
              pseoScore: { type: "number", minimum: 0, maximum: 100 },
              aiVisibilityScore: { type: "number", minimum: 0, maximum: 100 },
              citationsLikelihood: { type: "string", enum: ["LOW", "MEDIUM", "HIGH"] },
              recommendations: {
                type: "array",
                items: { type: "string" },
                minItems: 3,
                maxItems: 8,
              },
            },
            required: [
              "aeoScore",
              "geoScore",
              "pseoScore",
              "aiVisibilityScore",
              "citationsLikelihood",
              "recommendations",
            ],
          },
        },
      },
    });

    const text = response.output_text;
    const parsed = aiSchema.parse(JSON.parse(text));
    return {
      ...parsed,
      scanId: report.scanId,
      model: response.model,
      generatedAt: Date.now(),
    };
  } catch {
    return fallbackAi(report);
  }
}
