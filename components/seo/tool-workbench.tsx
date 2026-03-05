"use client";

import { useMemo, useState } from "react";
import { TOOL_CONFIG, type ToolSlug } from "@/lib/tools";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type JsonValue = Record<string, unknown> | Array<unknown> | string | number | null;

function pretty(value: JsonValue): string {
  if (typeof value === "string") return value;
  return JSON.stringify(value, null, 2);
}

function lineList(text: string): string[] {
  return text
    .split(/\n+/)
    .map((value) => value.trim())
    .filter(Boolean);
}

export function ToolWorkbench({ slug, initialScanId }: { slug: ToolSlug; initialScanId?: string }) {
  const [primary, setPrimary] = useState(initialScanId ?? "");
  const [secondary, setSecondary] = useState("");
  const [output, setOutput] = useState<string>("");
  const [pending, setPending] = useState(false);

  const meta = TOOL_CONFIG[slug];

  const helperText = useMemo(() => {
    if (slug === "bulk") return "Add one URL per line. Plan limits are applied automatically.";
    if (slug === "compare") return "Add 2-5 URLs, one per line, and run side-by-side comparison.";
    if (slug === "ai-suite") return "Provide a scan id from the results page to generate AI insights.";
    if (slug === "vitals") return "Enter a full URL for PSI-based vitals snapshot.";
    return "Use this utility to generate or analyze SEO artifacts.";
  }, [slug]);

  async function run() {
    setPending(true);
    try {
      if (slug === "bulk") {
        const urls = lineList(primary);
        const response = await fetch("/api/bulk-scan", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ urls }),
        });
        setOutput(pretty(await response.json()));
      } else if (slug === "compare") {
        const urls = lineList(primary);
        const response = await fetch("/api/compare", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ urls }),
        });
        setOutput(pretty(await response.json()));
      } else if (slug === "vitals") {
        const response = await fetch(`/api/vitals?url=${encodeURIComponent(primary)}`);
        setOutput(pretty(await response.json()));
      } else if (slug === "ai-suite") {
        const response = await fetch("/api/ai-suite", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ scanId: primary }),
        });
        setOutput(pretty(await response.json()));
      } else {
        const response = await fetch(`/api/tools/${slug}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            primary,
            secondary,
          }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          error?: string;
          output?: string;
          generatedAt?: number;
        };
        if (!response.ok) {
          setOutput(pretty(payload));
          return;
        }
        setOutput(payload.output ?? pretty(payload));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle>{meta.title}</CardTitle>
          <CardDescription>{meta.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            value={primary}
            onChange={(event) => setPrimary(event.target.value)}
            className="min-h-40"
            placeholder="Primary input"
          />
          <Input
            value={secondary}
            onChange={(event) => setSecondary(event.target.value)}
            placeholder="Secondary input (optional)"
          />
          <p className="text-xs text-slate-500">{helperText}</p>
          <Button onClick={run} disabled={pending}>
            {pending ? "Running..." : "Run tool"}
          </Button>
        </CardContent>
      </Card>

      <Card className="border-slate-200">
        <CardHeader>
          <CardTitle>Output</CardTitle>
          <CardDescription>Generated result from the selected tool.</CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="max-h-[480px] overflow-auto rounded-lg bg-slate-950 p-4 text-xs text-slate-100">{output || "Run the tool to see output."}</pre>
        </CardContent>
      </Card>
    </div>
  );
}
