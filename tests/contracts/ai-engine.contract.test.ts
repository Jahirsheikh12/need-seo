import { afterEach, describe, expect, it } from "bun:test";
import { generateAiSuite } from "../../lib/ai/engine";
import type { AuditReport } from "../../lib/contracts";
import { env } from "../../lib/env";

// generateAiSuite falls back to a formula on any error, so a broken provider call is
// invisible in the app. These tests fail if the model's own answer doesn't come through.
const answer = {
  aeoScore: 11,
  geoScore: 12,
  pseoScore: 13,
  aiVisibilityScore: 14,
  citationsLikelihood: "LOW",
  recommendations: ["one", "two", "three"],
};
const text = JSON.stringify(answer);
const report = {
  scanId: "scan-1",
  normalizedUrl: "https://example.com/",
  overallScore: 50,
  summary: { critical: 0, warnings: 0, passed: 0 },
  categoryScores: { meta: 50, content: 50, technical: 50, performance: 50, accessibility: 50, social: 50 },
  checks: [],
} as unknown as AuditReport;

const realFetch = globalThis.fetch;
const realEnv = { ...env };
afterEach(() => {
  globalThis.fetch = realFetch;
  Object.assign(env, realEnv);
});

function mockProvider(body: unknown) {
  const calls: { url: string; body: string }[] = [];
  globalThis.fetch = (async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), body: String(init?.body) });
    return Response.json(body);
  }) as typeof fetch;
  return calls;
}

describe("AI engine", () => {
  it("returns the scores OpenAI sends", async () => {
    Object.assign(env, { openAiApiKey: "test", aiModel: undefined, openAiModel: undefined });
    const calls = mockProvider({
      id: "r1",
      created_at: 1,
      model: "gpt-4.1-mini",
      output: [{ type: "message", role: "assistant", id: "m1", content: [{ type: "output_text", text, annotations: [] }] }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
    const result = await generateAiSuite(report, { provider: "openai" });
    expect(result).toMatchObject({ ...answer, scanId: "scan-1", model: "openai:gpt-4.1-mini" } as never);
    expect(calls[0].url).toContain("api.openai.com");
    expect(calls[0].body).toContain("SEO and AI search expert");
    expect(calls[0].body).toContain("ai_suite_result");
  });

  it("returns the scores OpenRouter sends", async () => {
    Object.assign(env, { openRouterApiKey: "test", aiModel: undefined, openRouterModel: "some/model" });
    const calls = mockProvider({
      id: "r1",
      created: 1,
      model: "some/model",
      object: "chat.completion",
      choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: text } }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
    const result = await generateAiSuite(report, { provider: "openrouter" });
    expect(result).toMatchObject({ ...answer, model: "openrouter:some/model" } as never);
    expect(calls[0].url).toContain("openrouter.ai");
    expect(calls[0].body).toContain("SEO and AI search expert");
    expect(calls[0].body).toContain("response-healing");
  });
});
