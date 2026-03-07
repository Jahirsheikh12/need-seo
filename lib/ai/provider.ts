export type AiProviderName = "openai" | "openrouter";

import type { AiPreferenceProvider, UserAiPreferences } from "@/lib/contracts";

export type AiProviderEnv = {
  aiProvider?: string;
  aiModel?: string;
  openAiApiKey?: string;
  openAiModel?: string;
  openRouterApiKey?: string;
  openRouterModel?: string;
  openRouterSiteUrl?: string;
  openRouterAppName?: string;
};

export type ResolvedAiProviderConfig = {
  provider: AiProviderName;
  model: string;
  apiKey?: string;
  openRouterSiteUrl?: string;
  openRouterAppName?: string;
};

export function isSupportedAiProvider(value: string | undefined): value is AiProviderName {
  return value === "openai" || value === "openrouter";
}

export function normalizeAiProvider(value: string | undefined): AiProviderName {
  return value === "openrouter" ? "openrouter" : "openai";
}

export function isSupportedAiPreferenceProvider(value: string | undefined): value is AiPreferenceProvider {
  return value === "system" || value === "openai" || value === "openrouter";
}

export function normalizeAiPreferenceProvider(value: string | undefined): AiPreferenceProvider {
  if (value === "openai" || value === "openrouter") return value;
  return "system";
}

export function normalizeAiModelOverride(value: string | undefined): string | undefined {
  const normalized = value?.trim();
  return normalized ? normalized.slice(0, 120) : undefined;
}

export function normalizeUserAiPreferences(input?: Partial<UserAiPreferences> | null): UserAiPreferences {
  return {
    provider: normalizeAiPreferenceProvider(input?.provider),
    ...(normalizeAiModelOverride(input?.model) ? { model: normalizeAiModelOverride(input?.model) } : {}),
  };
}

export function defaultAiModel(provider: AiProviderName): string {
  return provider === "openrouter" ? "google/gemma-3-4b-it:free" : "gpt-4.1-mini";
}

export function resolveAiProviderConfig(
  config: AiProviderEnv,
  preferences?: Partial<UserAiPreferences> | null,
): ResolvedAiProviderConfig {
  const normalizedPreferences = normalizeUserAiPreferences(preferences);
  const provider = normalizeAiProvider(
    normalizedPreferences.provider !== "system" ? normalizedPreferences.provider : config.aiProvider,
  );
  const modelOverride = normalizeAiModelOverride(normalizedPreferences.model);
  if (provider === "openrouter") {
    return {
      provider,
      model: modelOverride || config.aiModel || config.openRouterModel || defaultAiModel(provider),
      apiKey: config.openRouterApiKey,
      openRouterSiteUrl: config.openRouterSiteUrl,
      openRouterAppName: config.openRouterAppName,
    };
  }

  return {
    provider,
    model: modelOverride || config.aiModel || config.openAiModel || defaultAiModel(provider),
    apiKey: config.openAiApiKey,
  };
}
