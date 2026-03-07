import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest } from "@/lib/auth-session";
import { resolveAiProviderConfig, isSupportedAiPreferenceProvider, normalizeAiModelOverride } from "@/lib/ai/provider";
import { env } from "@/lib/env";
import { getOrCreateUser, updateUserAiPreferences } from "@/lib/store";

function buildEffectiveConfig(user: Awaited<ReturnType<typeof getOrCreateUser>>) {
  const effective = resolveAiProviderConfig(
    {
      aiProvider: env.aiProvider,
      aiModel: env.aiModel,
      openAiApiKey: env.openAiApiKey,
      openAiModel: env.openAiModel,
      openRouterApiKey: env.openRouterApiKey,
      openRouterModel: env.openRouterModel,
      openRouterSiteUrl: env.openRouterSiteUrl,
      openRouterAppName: env.openRouterAppName,
    },
    user.aiPreferences,
  );

  return {
    preferences: user.aiPreferences,
    effectiveProvider: effective.provider,
    effectiveModel: effective.model,
  };
}

export async function GET(request: NextRequest) {
  const session = await getAuthSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await getOrCreateUser(session.userId);
  return NextResponse.json(buildEffectiveConfig(user));
}

export async function POST(request: NextRequest) {
  const session = await getAuthSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    provider?: string;
    model?: string;
  };

  if (!isSupportedAiPreferenceProvider(body.provider)) {
    return NextResponse.json({ error: "Provider must be system, openai, or openrouter." }, { status: 400 });
  }

  const normalizedModel = normalizeAiModelOverride(body.model);
  const updated = await updateUserAiPreferences(session.userId, {
    provider: body.provider,
    ...(normalizedModel ? { model: normalizedModel } : {}),
  });

  return NextResponse.json(buildEffectiveConfig(updated));
}
