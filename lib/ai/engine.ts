import { generateText, Output } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { z } from "zod";
import type { AISuiteResult, AuditReport, UserAiPreferences } from "@/lib/contracts";
import { resolveAiProviderConfig } from "@/lib/ai/provider";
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

export async function generateAiSuite(report: AuditReport, preferences?: UserAiPreferences): Promise<AISuiteResult> {
  const providerConfig = resolveAiProviderConfig({
    aiProvider: env.aiProvider,
    aiModel: env.aiModel,
    openAiApiKey: env.openAiApiKey,
    openAiModel: env.openAiModel,
    openRouterApiKey: env.openRouterApiKey,
    openRouterModel: env.openRouterModel,
    openRouterSiteUrl: env.openRouterSiteUrl,
    openRouterAppName: env.openRouterAppName,
  }, preferences);

  if (!providerConfig.apiKey) {
    return fallbackAi(report);
  }

  try {
    const model =
      providerConfig.provider === "openrouter"
        ? createOpenRouter({
            apiKey: providerConfig.apiKey,
            compatibility: "strict",
            headers: {
              ...(providerConfig.openRouterSiteUrl ? { "HTTP-Referer": providerConfig.openRouterSiteUrl } : {}),
              ...(providerConfig.openRouterAppName ? { "X-Title": providerConfig.openRouterAppName } : {}),
            },
          })(providerConfig.model, {
            plugins: [{ id: "response-healing" }],
          })
        : createOpenAI({
            apiKey: providerConfig.apiKey,
          })(providerConfig.model);

    const result = await generateText({
      model,
      output: Output.object({ schema: aiSchema, name: "ai_suite_result" }),
      instructions:
        "You are an SEO and AI search expert. Return valid structured output only. Score every field from 0 to 100 and keep recommendations concise and actionable.",
      prompt: JSON.stringify({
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
    });
    return {
      ...result.output,
      scanId: report.scanId,
      model: `${providerConfig.provider}:${providerConfig.model}`,
      generatedAt: Date.now(),
    };
  } catch {
    return fallbackAi(report);
  }
}
