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
    <form onSubmit={onSubmit} className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <label className="block text-[15px] font-medium">
          Provider
          <span className="mt-2 block font-normal">
            <NativeSelect value={provider} onChange={(event) => setProvider(event.target.value as UserAiPreferences["provider"])}>
              <NativeSelectOption value="system">Default</NativeSelectOption>
              <NativeSelectOption value="openai">OpenAI</NativeSelectOption>
              <NativeSelectOption value="openrouter">OpenRouter</NativeSelectOption>
            </NativeSelect>
          </span>
        </label>
        <div>
          <label htmlFor="ai-model" className="block text-[15px] font-medium">Model</label>
          <Input
            id="ai-model"
            aria-describedby="ai-model-note"
            autoCapitalize="none"
            spellCheck={false}
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder={provider === "openrouter" ? "google/gemma-3-4b-it:free" : "gpt-4.1-mini"}
            className="mt-2"
          />
          <p id="ai-model-note" className="mt-2 text-sm text-muted-foreground">Leave empty to use the default.</p>
        </div>
      </div>

      <p className="rounded-lg bg-muted px-4 py-3">
        In use now: {resolved.effectiveProvider === "openai" ? "OpenAI" : "OpenRouter"}, <span className="font-mono text-sm break-all">{resolved.effectiveModel}</span>
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending} className="max-sm:w-full">
          {pending ? <LoaderCircle className="animate-spin" /> : null}
          {pending ? "Saving" : "Save model"}
        </Button>
        {status ? <p role={status === "Saved" ? "status" : "alert"} className={status === "Saved" ? "text-good" : "text-destructive"}>{status}</p> : null}
      </div>
    </form>
  );
}
