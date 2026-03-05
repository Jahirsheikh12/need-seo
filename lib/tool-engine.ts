import { TOOL_SLUGS, type ToolSlug } from "@/lib/tools";
import { normalizeUrl } from "@/lib/url";

type NonUtilityToolSlug = "bulk" | "compare" | "vitals" | "ai-suite";
export type UtilityToolSlug = Exclude<ToolSlug, NonUtilityToolSlug>;

export const UTILITY_TOOL_SLUGS = TOOL_SLUGS.filter(
  (slug): slug is UtilityToolSlug =>
    slug !== "bulk" && slug !== "compare" && slug !== "vitals" && slug !== "ai-suite",
);

type UtilityToolResponse = {
  output: string;
  generatedAt: number;
};

type UtilityToolInput = {
  primary: string;
  secondary?: string;
};

const MAX_INPUT_CHARS = 40_000;
const MAX_LINES = 1_000;

function trimInput(value: string | undefined): string {
  return (value ?? "").trim();
}

function lineList(text: string): string[] {
  return text
    .split(/\n+/)
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, MAX_LINES);
}

function assertInputSize(primary: string, secondary: string): void {
  const length = primary.length + secondary.length;
  if (length > MAX_INPUT_CHARS) {
    throw new Error(`Input is too large. Max ${MAX_INPUT_CHARS.toLocaleString()} characters.`);
  }
}

function toPrettyJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function safeCanonicalUrl(input: string | undefined, fallback: string): string {
  if (!input?.trim()) return fallback;
  try {
    return normalizeUrl(input);
  } catch {
    return fallback;
  }
}

function runSchema(primary: string, secondary: string): string {
  return toPrettyJson({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: primary || "My Website",
    url: safeCanonicalUrl(secondary, "https://example.com/"),
    potentialAction: {
      "@type": "SearchAction",
      target: `${safeCanonicalUrl(secondary, "https://example.com/")}search?q={query}`,
      "query-input": "required name=query",
    },
  });
}

function runSerp(primary: string, secondary: string): string {
  const title = (primary || "Your SEO title appears here").slice(0, 70);
  const description = (secondary || "Description snippet appears here with compelling text and keyword relevance.")
    .slice(0, 160)
    .trim();
  return [
    "Google Preview",
    "https://example.com/",
    title,
    `${description}${description.endsWith(".") ? "" : "..."}`,
  ].join("\n");
}

function runRobotsTxt(primary: string): string {
  const base = safeCanonicalUrl(primary || "https://example.com/", "https://example.com/");
  const origin = new URL(base).origin;
  return [
    "User-agent: *",
    "Allow: /",
    "",
    "# Block low-value sections",
    "Disallow: /admin/",
    "Disallow: /internal/",
    "",
    `Sitemap: ${origin}/sitemap.xml`,
  ].join("\n");
}

function runOpenGraph(primary: string, secondary: string): string {
  const title = primary || "Your OG title";
  const description = secondary || "OG description";
  return [
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:url" content="https://example.com/" />',
    '<meta property="og:image" content="https://example.com/og-image.png" />',
    '<meta name="twitter:card" content="summary_large_image" />',
  ].join("\n");
}

function runMetaTags(primary: string, secondary: string): string {
  return [
    `<title>${primary || "SEO Title"}</title>`,
    `<meta name="description" content="${secondary || "SEO description"}" />`,
    '<meta name="robots" content="index,follow" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<link rel="canonical" href="https://example.com/" />',
  ].join("\n");
}

function runHreflang(secondary: string): string {
  const domain = safeCanonicalUrl(secondary, "https://example.com/");
  const origin = new URL(domain).origin;
  return [
    `<link rel="alternate" hreflang="en" href="${origin}/en" />`,
    `<link rel="alternate" hreflang="en-us" href="${origin}/us" />`,
    `<link rel="alternate" hreflang="en-in" href="${origin}/in" />`,
    `<link rel="alternate" hreflang="x-default" href="${origin}/" />`,
  ].join("\n");
}

function runKeywordDensity(primary: string, secondary: string): string {
  const words = primary
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const keyword = (secondary || words[0] || "seo").toLowerCase();
  const hits = words.filter((value) => value === keyword).length;
  const density = words.length ? Number(((hits / words.length) * 100).toFixed(2)) : 0;

  return toPrettyJson({
    keyword,
    hits,
    wordCount: words.length,
    densityPercent: density,
  });
}

function runRedirects(primary: string, secondary: string): string {
  const rows = lineList(primary);
  const format = secondary.toLowerCase() === "apache" ? "apache" : "nginx";

  if (!rows.length) {
    throw new Error("Provide at least one redirect line in the format /from,/to.");
  }

  return rows
    .map((row) => {
      const [fromRaw, toRaw] = row.split(",").map((value) => value.trim());
      const from = fromRaw || "/old";
      const to = toRaw || "/new";
      return format === "apache"
        ? `Redirect 301 ${from} ${to}`
        : `rewrite ^${from.replace(/\/$/, "")}$ ${to} permanent;`;
    })
    .join("\n");
}

function runSitemap(primary: string): string {
  const urls = lineList(primary);
  if (!urls.length) {
    throw new Error("Provide at least one URL for the sitemap.");
  }

  const normalizedUrls = urls.map((url) => safeCanonicalUrl(url, "https://example.com/"));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...normalizedUrls.map(
      (url) => `  <url><loc>${url}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`,
    ),
    "</urlset>",
  ].join("\n");
}

function runDisavow(primary: string): string {
  const domains = lineList(primary);
  if (!domains.length) {
    throw new Error("Provide at least one domain to disavow.");
  }

  return [
    "# Disavow file generated by My SEO Platform",
    "# Submit in Google Search Console",
    ...domains.map((domain) => (domain.startsWith("domain:") ? domain : `domain:${domain}`)),
  ].join("\n");
}

function runWordCounter(primary: string): string {
  const words = primary.trim().split(/\s+/).filter(Boolean);
  const chars = primary.length;
  const charsNoSpace = primary.replace(/\s/g, "").length;
  const sentences = primary
    .split(/[.!?]+/)
    .map((segment) => segment.trim())
    .filter(Boolean).length;
  const readingMinutes = Number((words.length / 220).toFixed(2));

  return toPrettyJson({
    words: words.length,
    characters: chars,
    charactersNoSpaces: charsNoSpace,
    sentences,
    readingMinutes,
  });
}

function runUtmBuilder(primary: string, secondary: string): string {
  const base = safeCanonicalUrl(primary || "https://example.com/", "https://example.com/");
  const campaign = secondary || "spring-launch";
  const params = new URLSearchParams();
  params.set("utm_source", "newsletter");
  params.set("utm_medium", "email");
  params.set("utm_campaign", campaign);
  return `${base}${base.includes("?") ? "&" : "?"}${params.toString()}`;
}

function runChecklist(): string {
  return [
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
  ].join("\n");
}

export function isUtilityToolSlug(value: string): value is UtilityToolSlug {
  return UTILITY_TOOL_SLUGS.includes(value as UtilityToolSlug);
}

export function runUtilityTool(slug: UtilityToolSlug, input: UtilityToolInput): UtilityToolResponse {
  const primary = trimInput(input.primary);
  const secondary = trimInput(input.secondary);
  assertInputSize(primary, secondary);

  let output = "";

  if (slug === "schema") output = runSchema(primary, secondary);
  else if (slug === "serp") output = runSerp(primary, secondary);
  else if (slug === "robots-txt") output = runRobotsTxt(primary);
  else if (slug === "open-graph") output = runOpenGraph(primary, secondary);
  else if (slug === "meta-tags") output = runMetaTags(primary, secondary);
  else if (slug === "hreflang") output = runHreflang(secondary);
  else if (slug === "keyword-density") output = runKeywordDensity(primary, secondary);
  else if (slug === "redirects") output = runRedirects(primary, secondary);
  else if (slug === "sitemap-generator") output = runSitemap(primary);
  else if (slug === "disavow-generator") output = runDisavow(primary);
  else if (slug === "word-counter") output = runWordCounter(primary);
  else if (slug === "utm-builder") output = runUtmBuilder(primary, secondary);
  else if (slug === "seo-checklist") output = runChecklist();
  else output = "Unsupported tool";

  return {
    output,
    generatedAt: Date.now(),
  };
}
