"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { UserAiPreferences } from "@/lib/contracts";

type Props = {
  initialPreferences: UserAiPreferences;
  effectiveProvider: "openai" | "openrouter";
  effectiveModel: string;
};

type SettingsResponse = {
  preferences: UserAiPreferences;
  effectiveProvider: "openai" | "openrouter";
  effectiveModel: string;
};

export function AiPreferencesForm({ initialPreferences, effectiveProvider, effectiveModel }: Props) {
  const [provider, setProvider] = useState<UserAiPreferences["provider"]>(initialPreferences.provider);
  const [model, setModel] = useState(initialPreferences.model ?? "");
  const [resolved, setResolved] = useState({ effectiveProvider, effectiveModel });
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setStatus(null);

    try {
      const response = await fetch("/api/settings/ai", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ provider, model }),
      });

      const payload = (await response.json().catch(() => ({}))) as Partial<SettingsResponse> & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to update AI settings.");
      }

      if (payload.preferences) {
        setProvider(payload.preferences.provider);
        setModel(payload.preferences.model ?? "");
      }
      if (payload.effectiveProvider && payload.effectiveModel) {
        setResolved({
          effectiveProvider: payload.effectiveProvider,
          effectiveModel: payload.effectiveModel,
        });
      }
      setStatus("Saved");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Failed to update AI settings.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
        <label className="block space-y-2">
          <span className="block text-sm font-medium text-foreground">Provider</span>
          <NativeSelect value={provider} onChange={(event) => setProvider(event.target.value as UserAiPreferences["provider"])}>
            <NativeSelectOption value="system">System default</NativeSelectOption>
            <NativeSelectOption value="openai">OpenAI</NativeSelectOption>
            <NativeSelectOption value="openrouter">OpenRouter</NativeSelectOption>
          </NativeSelect>
        </label>

        <label className="block space-y-2">
          <span className="block text-sm font-medium text-foreground">Model override</span>
          <Input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder={provider === "openrouter" ? "google/gemma-3-4b-it:free" : "gpt-4.1-mini"}
          />
          <p className="text-xs text-muted-foreground">
            Leave blank to use the deployment default. OpenRouter free-model example: <code className="font-mono text-foreground">google/gemma-3-4b-it:free</code>.
          </p>
        </label>
      </div>

      <div className="rounded-xl bg-muted/60 px-4 py-3 text-sm">
        <p className="text-muted-foreground">
          Effective provider: <span className="font-medium text-foreground">{resolved.effectiveProvider}</span>
        </p>
        <p className="text-muted-foreground">
          Effective model: <span className="font-mono font-medium text-primary">{resolved.effectiveModel}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" /> : null}
          {pending ? "Saving…" : "Save AI settings"}
        </Button>
        {status ? <p key={status} role="status" className="m-rise text-sm text-muted-foreground">{status}</p> : null}
      </div>
    </form>
  );
}
