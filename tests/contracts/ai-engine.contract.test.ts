import { afterEach, describe, expect, it } from "bun:test";
import { schemaFor } from "../../components/seo/ai-fixes";
import { checkAiAnswers, generateAiSuite, mentions } from "../../lib/ai/engine";
import type { AuditReport } from "../../lib/contracts";
import { env } from "../../lib/env";

const answer = {
  aeoScore: 11,
  geoScore: 12,
  pseoScore: 13,
  aiVisibilityScore: 14,
  citationsLikelihood: "LOW",
  recommendations: ["one", "two", "three"],
  fixes: { title: "New title", description: "New description", heading: "Heading", faq: [], schemaType: "WebPage" },
};
const text = JSON.stringify(answer);
const report = {
  scanId: "scan-1",
  normalizedUrl: "https://1.1.1.1/",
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
    if (String(url).startsWith("https://1.1.1.1")) return new Response("<title>Old</title><p>Words on the page</p>", { headers: { "content-type": "text/html" } });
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
    expect(calls[0].body).toContain("Words on the page");
  });

  it("throws instead of making scores up when the model fails", async () => {
    Object.assign(env, { openAiApiKey: "test" });
    mockProvider({ nonsense: true });
    await expect(generateAiSuite(report, { provider: "openai" })).rejects.toThrow();
    Object.assign(env, { openAiApiKey: undefined });
    await expect(generateAiSuite(report, { provider: "openai" })).rejects.toThrow("AI isn't set up");
  });

  it("finds the brand and the site in an answer, without naming them in the question", async () => {
    Object.assign(env, { openAiApiKey: "test", aiModel: undefined, openAiModel: undefined });
    const annotations = [{ type: "url_citation", start_index: 0, end_index: 4, url: "https://www.acme.com/shoes", title: "Shoes" }];
    const calls = mockProvider({
      id: "r1", created_at: 1, model: "gpt-4.1-mini",
      output: [{ type: "web_search_call", id: "w1", status: "completed", action: { type: "search", query: "shoes" } }, { type: "message", role: "assistant", id: "m1", content: [{ type: "output_text", text: "Try Acme Shoes.", annotations }] }],
      usage: { input_tokens: 1, output_tokens: 1 },
    });
    const { answers } = await checkAiAnswers("https://acme.com/", "Acme", ["Best shoes?"], { provider: "openai" });
    expect(answers[0]).toMatchObject({ mentioned: true, cited: true, sources: ["https://www.acme.com/shoes"] });
    expect(calls[0].body).toContain("web_search");
    expect(calls[0].body.toLowerCase()).not.toContain("acme");
  });

  it("matches a brand as a whole word", () => {
    expect(mentions("I like ACME, too", "acme")).toBe(true);
    expect(mentions("Acmeology", "acme")).toBe(false);
    expect(mentions("कॉफी बीन्स बढ़िया है", "कॉफी बीन्स")).toBe(true);
    expect(mentions("C++ (really)", "C++")).toBe(true);
  });

  it("writes schema that text from a page can't break out of", () => {
    const schema = schemaFor({ ...answer.fixes, title: "</script><script>alert(1)", schemaType: "Article", faq: [{ question: "Q", answer: "A" }] });
    expect(schema.match(/<\/script>/g)).toHaveLength(1);
    const json = JSON.parse(schema.split("\n").slice(1, -1).join("\n"));
    expect(json["@graph"][0].headline).toBe("</script><script>alert(1)");
    expect(json["@graph"][1]["@type"]).toBe("FAQPage");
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
