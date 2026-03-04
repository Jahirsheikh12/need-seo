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
      } else if (slug === "schema") {
        const schema = {
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: primary || "My Website",
          url: secondary || "https://example.com",
          potentialAction: {
            "@type": "SearchAction",
            target: `${secondary || "https://example.com"}/search?q={query}`,
            "query-input": "required name=query",
          },
        };
        setOutput(pretty(schema));
      } else if (slug === "serp") {
        setOutput(
          [
            "Google Preview",
            `${secondary || "https://example.com"}`,
            `${primary || "Your SEO title appears here"}`,
            `${(secondary || "Description snippet appears here with compelling text and keyword relevance.").slice(0, 155)}...`,
          ].join("\n"),
        );
      } else if (slug === "robots-txt") {
        setOutput([
          "User-agent: *",
          "Allow: /",
          "",
          "# Block low-value sections",
          "Disallow: /admin/",
          "Disallow: /internal/",
          "",
          `Sitemap: ${(primary || "https://example.com").replace(/\/$/, "")}/sitemap.xml`,
        ].join("\n"));
      } else if (slug === "open-graph") {
        setOutput([
          `<meta property=\"og:title\" content=\"${primary || "Your OG title"}\" />`,
          `<meta property=\"og:description\" content=\"${secondary || "OG description"}\" />`,
          `<meta property=\"og:type\" content=\"website\" />`,
          `<meta property=\"og:url\" content=\"https://example.com\" />`,
          `<meta property=\"og:image\" content=\"https://example.com/og-image.png\" />`,
          `<meta name=\"twitter:card\" content=\"summary_large_image\" />`,
        ].join("\n"));
      } else if (slug === "meta-tags") {
        setOutput([
          `<title>${primary || "SEO Title"}</title>`,
          `<meta name=\"description\" content=\"${secondary || "SEO description"}\" />`,
          `<meta name=\"robots\" content=\"index,follow\" />`,
          `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />`,
          `<link rel=\"canonical\" href=\"https://example.com\" />`,
        ].join("\n"));
      } else if (slug === "hreflang") {
        const domain = secondary || "https://example.com";
        setOutput([
          `<link rel=\"alternate\" hreflang=\"en\" href=\"${domain}/en\" />`,
          `<link rel=\"alternate\" hreflang=\"en-us\" href=\"${domain}/us\" />`,
          `<link rel=\"alternate\" hreflang=\"en-in\" href=\"${domain}/in\" />`,
          `<link rel=\"alternate\" hreflang=\"x-default\" href=\"${domain}\" />`,
        ].join("\n"));
      } else if (slug === "keyword-density") {
        const text = primary || "";
        const words = text
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, " ")
          .split(/\s+/)
          .filter(Boolean);
        const keyword = (secondary || words[0] || "seo").toLowerCase();
        const hits = words.filter((value) => value === keyword).length;
        const density = words.length ? ((hits / words.length) * 100).toFixed(2) : "0.00";
        setOutput(pretty({ keyword, hits, wordCount: words.length, densityPercent: density }));
      } else if (slug === "redirects") {
        const rows = lineList(primary);
        const format = (secondary || "nginx").toLowerCase();
        if (format === "apache") {
          setOutput(rows.map((row) => {
            const [from, to] = row.split(",").map((v) => v.trim());
            return `Redirect 301 ${from || "/old"} ${to || "/new"}`;
          }).join("\n"));
        } else {
          setOutput(rows.map((row) => {
            const [from, to] = row.split(",").map((v) => v.trim());
            return `rewrite ^${from || "/old"}$ ${to || "/new"} permanent;`;
          }).join("\n"));
        }
      } else if (slug === "sitemap-generator") {
        const urls = lineList(primary);
        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...urls.map((url) => `  <url><loc>${url}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`),
          "</urlset>",
        ].join("\n");
        setOutput(xml);
      } else if (slug === "disavow-generator") {
        const domains = lineList(primary);
        setOutput([
          "# Disavow file generated by My SEO Platform",
          "# Submit in Google Search Console",
          ...domains.map((domain) => (domain.startsWith("domain:") ? domain : `domain:${domain}`)),
        ].join("\n"));
      } else if (slug === "word-counter") {
        const text = primary || "";
        const words = text.trim().split(/\s+/).filter(Boolean);
        const chars = text.length;
        const charsNoSpace = text.replace(/\s/g, "").length;
        const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean).length;
        const readingMinutes = (words.length / 220).toFixed(2);
        setOutput(pretty({ words: words.length, characters: chars, charactersNoSpaces: charsNoSpace, sentences, readingMinutes }));
      } else if (slug === "utm-builder") {
        const base = primary || "https://example.com";
        const params = new URLSearchParams();
        params.set("utm_source", "newsletter");
        params.set("utm_medium", "email");
        params.set("utm_campaign", secondary || "spring-launch");
        setOutput(`${base}${base.includes("?") ? "&" : "?"}${params.toString()}`);
      } else if (slug === "seo-checklist") {
        setOutput([
          "[ ] Add unique title and meta description",
          "[ ] Ensure one H1 and proper heading hierarchy",
          "[ ] Add canonical and robots directives",
          "[ ] Validate structured data",
          "[ ] Optimize Core Web Vitals",
          "[ ] Add internal links for key pages",
          "[ ] Generate and submit sitemap.xml",
          "[ ] Validate mobile viewport and accessibility",
          "[ ] Add Open Graph and Twitter cards",
          "[ ] Monitor ranking and iterate monthly",
        ].join("\n"));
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
