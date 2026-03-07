import { describe, expect, it } from "bun:test";
import {
  defaultAiModel,
  isSupportedAiProvider,
  normalizeAiProvider,
  resolveAiProviderConfig,
} from "../../lib/ai/provider";

describe("ai provider contracts", () => {
  it("defaults unsupported provider values to openai", () => {
    expect(normalizeAiProvider(undefined)).toBe("openai");
    expect(normalizeAiProvider("invalid")).toBe("openai");
    expect(isSupportedAiProvider("openrouter")).toBe(true);
    expect(isSupportedAiProvider("openai")).toBe(true);
    expect(isSupportedAiProvider("invalid")).toBe(false);
  });

  it("resolves openai provider config with explicit model override", () => {
    const config = resolveAiProviderConfig({
      aiProvider: "openai",
      aiModel: "gpt-5-mini",
      openAiApiKey: "sk-live-123",
      openAiModel: "gpt-4.1-mini",
    });

    expect(config.provider).toBe("openai");
    expect(config.model).toBe("gpt-5-mini");
    expect(config.apiKey).toBe("sk-live-123");
  });

  it("resolves openrouter provider config with router metadata", () => {
    const config = resolveAiProviderConfig({
      aiProvider: "openrouter",
      openRouterApiKey: "or-key",
      openRouterModel: "google/gemma-3-4b-it:free",
      openRouterSiteUrl: "https://app.example.com",
      openRouterAppName: "my-seo-platform",
    });

    expect(config.provider).toBe("openrouter");
    expect(config.model).toBe("google/gemma-3-4b-it:free");
    expect(config.apiKey).toBe("or-key");
    expect(config.openRouterSiteUrl).toBe("https://app.example.com");
    expect(config.openRouterAppName).toBe("my-seo-platform");
  });

  it("provides stable defaults for both supported providers", () => {
    expect(defaultAiModel("openai")).toBe("gpt-4.1-mini");
    expect(defaultAiModel("openrouter")).toBe("google/gemma-3-4b-it:free");
  });

  it("applies user preferences over env defaults", () => {
    const config = resolveAiProviderConfig(
      {
        aiProvider: "openai",
        openAiApiKey: "sk-live-123",
        openAiModel: "gpt-4.1-mini",
        openRouterApiKey: "or-key",
        openRouterModel: "google/gemma-3-4b-it:free",
      },
      {
        provider: "openrouter",
        model: "meta-llama/llama-3.3-8b-instruct:free",
      },
    );

    expect(config.provider).toBe("openrouter");
    expect(config.model).toBe("meta-llama/llama-3.3-8b-instruct:free");
    expect(config.apiKey).toBe("or-key");
  });
});
