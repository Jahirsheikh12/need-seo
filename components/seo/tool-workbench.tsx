"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { ToolArt } from "@/components/seo/art";
import { ToolResult, type ResultData } from "@/components/seo/tool-result";
import { type Field, lines, TOOL_SPECS, validate, type Values } from "@/components/seo/tool-specs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import type { ToolSlug } from "@/lib/tools";
import { cn } from "@/lib/utils";

export type ScanOption = { id: string; label: string };

async function post(path: string, body: unknown): Promise<ResultData> {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify(body),
  });
  return read(response);
}

async function read(response: Response): Promise<ResultData> {
  const payload = (await response.json().catch(() => ({}))) as ResultData & { error?: string };
  if (!response.ok) throw new Error(payload.error ?? "That didn't work. Try again.");
  return payload;
}

/** Waits for a background job, two seconds at a time. */
async function waitForJob(pollUrl: string): Promise<ResultData> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const { job } = (await read(await fetch(pollUrl, { cache: "no-store" }))) as { job?: { status?: string; output?: ResultData; lastError?: string } };
    if (job?.status === "COMPLETED") return job.output ?? {};
    if (job?.status === "FAILED") throw new Error(job.lastError ?? "The job failed.");
  }
  throw new Error("Still running. Check the dashboard for the result in a few minutes.");
}

async function send(slug: ToolSlug, values: Values, background: boolean): Promise<ResultData> {
  const { primary, secondary = "" } = TOOL_SPECS[slug].request(values);
  if (slug === "vitals") return read(await fetch(`/api/vitals?url=${encodeURIComponent(primary)}`));
  if (slug !== "bulk" && slug !== "compare" && slug !== "ai-suite") return post(`/api/tools/${slug}`, { primary, secondary });

  const path = { bulk: "/api/bulk-scan", compare: "/api/compare", "ai-suite": "/api/ai-suite" }[slug];
  const payload = await post(path, { ...(slug === "ai-suite" ? { scanId: primary } : { urls: lines(primary) }), async: background });
  return payload.async && typeof payload.pollUrl === "string" ? waitForJob(payload.pollUrl) : payload;
}

function FieldInput({ field, value, error, scans, onChange }: { field: Field; value: string; error?: string; scans: ScanOption[]; onChange: (value: string) => void }) {
  const { name, label, kind = "text", hint, placeholder, options, optional, ideal } = field;
  const id = `field-${name}`;
  const shared = {
    id,
    name,
    value,
    placeholder,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": hint || error || ideal ? `${id}-note` : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>) => onChange(event.target.value),
  };
  const choices = kind === "scan" ? scans.map(({ id: scanId, label: page }) => [scanId, page] as const) : options;
  const length = value.trim().length;
  const fits = ideal && length >= ideal[0] && length <= ideal[1];

  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between gap-3 text-[15px] font-medium">
        {label}
        {optional ? <span className="text-sm font-normal text-muted-foreground">Optional</span> : null}
      </label>
      <div className="mt-2">
        {choices ? (
          <NativeSelect {...shared}>
            {kind === "scan" ? <NativeSelectOption value="">Choose a page</NativeSelectOption> : null}
            {choices.map(([option, text]) => <NativeSelectOption key={option} value={option}>{text}</NativeSelectOption>)}
          </NativeSelect>
        ) : kind === "urls" || kind === "lines" ? (
          <Textarea {...shared} rows={4} spellCheck={false} autoCapitalize="none" className="font-mono text-base" />
        ) : kind === "prose" ? (
          <Textarea {...shared} rows={name === "text" ? 9 : 3} className={name === "text" ? "max-h-96" : undefined} />
        ) : (
          <Input {...shared} type={kind === "date" ? "date" : "text"} inputMode={kind === "url" ? "url" : undefined} autoCapitalize={kind === "url" ? "none" : undefined} spellCheck={kind === "url" ? false : undefined} />
        )}
      </div>
      {error || hint || ideal ? (
        <p id={`${id}-note`} className={cn("mt-2 text-sm", error ? "font-medium text-destructive" : "text-muted-foreground")}>
          {error ?? hint}
          {!error && ideal ? <span className={fits ? "text-good" : undefined}>{length} characters. Aim for {ideal[0]} to {ideal[1]}.</span> : null}
        </p>
      ) : null}
    </div>
  );
}

export function ToolWorkbench({ slug, prefill = {}, scans = [] }: { slug: ToolSlug; prefill?: Values; scans?: ScanOption[] }) {
  const spec = TOOL_SPECS[slug];
  const canRunInBackground = slug === "bulk" || slug === "compare" || slug === "ai-suite";
  const [values, setValues] = useState<Values>(() => ({ ...Object.fromEntries(spec.fields.map(({ name, initial = "" }) => [name, initial])), ...prefill }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [background, setBackground] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [result, setResult] = useState<ResultData | null>(null);
  const resultRef = useRef<HTMLElement>(null);

  // On a phone the result lands below the form, so bring it into view.
  useEffect(() => {
    if ((result || failure) && matchMedia("(max-width: 1279px)").matches) resultRef.current?.scrollIntoView({ block: "start" });
  }, [result, failure]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const found = validate(spec, values);
    setErrors(found);
    const first = spec.fields.find(({ name }) => found[name]);
    if (first) {
      form.querySelector<HTMLElement>(`#field-${first.name}`)?.focus();
      return;
    }
    setPending(true);
    setFailure(null);
    setResult(null);
    try {
      setResult(await send(slug, values, background));
    } catch (error) {
      setFailure(error instanceof TypeError ? "We couldn't reach the server. Check your connection and try again." : error instanceof Error ? error.message : "That didn't work. Try again.");
    } finally {
      setPending(false);
    }
  }

  function change(name: string, value: string) {
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <form onSubmit={onSubmit} noValidate aria-label="Tool input" className="rounded-2xl border bg-card p-5 sm:p-7">
        {spec.fields.length ? (
          <div className="grid gap-x-4 gap-y-6 sm:grid-cols-2">
            {spec.fields.map((field) =>
              field.when && !field.when(values) ? null : (
                <div key={field.name} className={field.half ? undefined : "sm:col-span-2"}>
                  <FieldInput field={field} value={values[field.name] ?? ""} error={errors[field.name]} scans={scans} onChange={(value) => change(field.name, value)} />
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="text-muted-foreground">Nothing to fill in. The list covers technical work, page content and monitoring.</p>
        )}

        {canRunInBackground ? (
          <label className="mt-6 flex min-h-11 cursor-pointer items-center gap-3">
            <Switch checked={background} onCheckedChange={setBackground} />
            <span>Run in the background<span className="block text-sm text-muted-foreground">You can leave this page. The result goes to your dashboard.</span></span>
          </label>
        ) : null}

        <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Button type="submit" size="lg" disabled={pending || (slug === "ai-suite" && scans.length === 0)}>
            {pending ? "Working" : spec.action}
            {pending ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
          </Button>
          {spec.example ? (
            <Button type="button" size="lg" variant="ghost" disabled={pending} onClick={() => { setValues(spec.example!); setErrors({}); }}>Fill in an example</Button>
          ) : null}
        </div>
      </form>

      <section ref={resultRef} aria-label="Result" aria-live="polite" aria-busy={pending} className="min-w-0 scroll-mt-20 rounded-2xl border bg-card xl:sticky xl:top-6">
        {failure ? (
          <div className="p-5 sm:p-7">
            <h2 className="text-2xl text-bad">Nothing was created</h2>
            <p className="mt-2">{failure}</p>
          </div>
        ) : result ? (
          <ToolResult slug={slug} data={result} />
        ) : (
          <div className={cn("grid min-h-72 place-items-center rounded-2xl p-7 text-center xl:min-h-96", pending && "m-shimmer")}>
            <div>
              <ToolArt slug={slug} className="mx-auto h-28" />
              <p className="mt-6 text-muted-foreground">
                {pending ? (canRunInBackground ? "This can take up to a minute." : "Working on it.") : slug === "ai-suite" && scans.length === 0 ? "Audit a page first, then score it here." : "Your result shows here."}
              </p>
              {slug === "ai-suite" && scans.length === 0 ? <Button asChild className="mt-5"><Link href="/#audit">Audit a page</Link></Button> : null}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
