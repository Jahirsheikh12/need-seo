import type { Metadata } from "next";
import { AiPreferencesForm } from "@/components/seo/ai-preferences-form";
import { resolveAiProviderConfig } from "@/lib/ai/provider";
import { requireAuthSession } from "@/lib/auth-session";
import { env } from "@/lib/env";
import { signedInUserContext } from "@/lib/user-context";

export const metadata: Metadata = { title: "AI model" };

export default async function AiSettingsPage() {
  const session = await requireAuthSession("/settings/ai");
  const { user } = await signedInUserContext(session.userId);
  const effective = resolveAiProviderConfig(env, user.aiPreferences);

  return (
    <section>
      <h2 className="text-2xl">Model for AI fixes and search scores</h2>
      <p className="mt-2 mb-7 text-muted-foreground">Keep the default, or choose the provider and model that score your pages.</p>
      <AiPreferencesForm initialPreferences={user.aiPreferences} effectiveProvider={effective.provider} effectiveModel={effective.model} />
    </section>
  );
}
