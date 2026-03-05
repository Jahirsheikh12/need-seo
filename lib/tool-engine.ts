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
const STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "been", "by", "for", "from", "had", "has", "have",
  "he", "her", "his", "i", "if", "in", "into", "is", "it", "its", "me", "my", "of", "on", "or",
  "our", "ours", "she", "so", "that", "the", "their", "them", "they", "this", "to", "too", "up",
  "us", "was", "we", "were", "what", "when", "where", "which", "who", "why", "will", "with", "you",
  "your",
]);

type SecondaryOptions = Record<string, string>;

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

function escapeHtmlAttribute(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("\"", "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function safeCanonicalUrl(input: string | undefined, fallback: string): string {
  if (!input?.trim()) return fallback;
  try {
    return normalizeUrl(input);
  } catch {
    return fallback;
  }
}

function parseSecondaryOptions(secondary: string): SecondaryOptions {
  if (!secondary) return {};

  try {
    if (secondary.trim().startsWith("{")) {
      const parsed = JSON.parse(secondary) as Record<string, unknown>;
      return Object.fromEntries(
        Object.entries(parsed).map(([key, value]) => [key.trim().toLowerCase(), String(value ?? "").trim()]),
      );
    }
  } catch {
    // Fallback to key-value parsing.
  }

  const options: SecondaryOptions = {};
  const chunks = secondary
    .split(/[,\n;]+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  for (const chunk of chunks) {
    if (!chunk.includes("=") && !chunk.includes(":")) {
      continue;
    }
    const separator = chunk.includes("=") ? "=" : ":";
    const [rawKey, ...rawValue] = chunk.split(separator);
    const key = rawKey.trim().toLowerCase();
    const value = rawValue.join(separator).trim();
    if (!key || !value) continue;
    options[key] = value;
  }

  return options;
}

function pickOption(
  options: SecondaryOptions,
  aliases: string[],
  fallback = "",
): string {
  for (const alias of aliases) {
    const value = options[alias.toLowerCase()];
    if (value?.trim()) return value.trim();
  }
  return fallback;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function countMap(values: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const value of values) {
    map.set(value, (map.get(value) ?? 0) + 1);
  }
  return map;
}

function estimateSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;

  const reduced = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "");
  const groups = reduced.match(/[aeiouy]{1,2}/g);
  return Math.max(groups?.length ?? 1, 1);
}

function ensureAbsoluteUrl(url: string): string {
  return safeCanonicalUrl(url, "https://example.com/");
}

function runSchema(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const schemaType = pickOption(options, ["type", "schema", "@type"], "website").toLowerCase();
  const siteUrl = ensureAbsoluteUrl(pickOption(options, ["url", "site", "site_url"], "https://example.com/"));
  const name = primary || pickOption(options, ["name", "title"], "My Website");
  const description = pickOption(options, ["description", "desc"], "SEO-optimized page.");
  const image = ensureAbsoluteUrl(pickOption(options, ["image", "img"], "https://example.com/og-image.png"));

  if (schemaType === "article") {
    return toPrettyJson({
      "@context": "https://schema.org",
      "@type": "Article",
      headline: name,
      description,
      image,
      author: {
        "@type": "Person",
        name: pickOption(options, ["author"], "Editorial Team"),
      },
      publisher: {
        "@type": "Organization",
        name: pickOption(options, ["publisher", "brand"], "My Website"),
      },
      mainEntityOfPage: siteUrl,
      datePublished: pickOption(options, ["published"], new Date().toISOString()),
    });
  }

  if (schemaType === "product") {
    const price = pickOption(options, ["price"], "49.00");
    const currency = pickOption(options, ["currency"], "USD");
    return toPrettyJson({
      "@context": "https://schema.org",
      "@type": "Product",
      name,
      description,
      image,
      brand: {
        "@type": "Brand",
        name: pickOption(options, ["brand"], "My Brand"),
      },
      offers: {
        "@type": "Offer",
        priceCurrency: currency,
        price,
        availability: "https://schema.org/InStock",
        url: siteUrl,
      },
    });
  }

  if (schemaType === "faq") {
    const qaPairs = lineList(primary)
      .map((line) => {
        const [q, a] = line.split("|").map((part) => part?.trim());
        return q && a ? { q, a } : null;
      })
      .filter((value): value is { q: string; a: string } => Boolean(value))
      .slice(0, 25);

    const entities = qaPairs.length
      ? qaPairs.map((pair) => ({
          "@type": "Question",
          name: pair.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: pair.a,
          },
        }))
      : [
          {
            "@type": "Question",
            name: "What is this page about?",
            acceptedAnswer: {
              "@type": "Answer",
              text: description,
            },
          },
        ];

    return toPrettyJson({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: entities,
    });
  }

  return toPrettyJson({
    "@context": "https://schema.org",
    "@type": "WebSite",
    name,
    description,
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}search?q={query}`,
      "query-input": "required name=query",
    },
  });
}

function runSerp(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const url = ensureAbsoluteUrl(pickOption(options, ["url"], "https://example.com/"));
  const title = (primary || pickOption(options, ["title"], "Your SEO title appears here")).slice(0, 70);
  const description = (
    pickOption(options, ["description", "desc"], "Description snippet appears here with compelling text and keyword relevance.")
  )
    .slice(0, 160)
    .trim();

  const titleLength = title.length;
  const descriptionLength = description.length;
  const approxTitlePixels = title
    .split("")
    .reduce((sum, ch) => sum + (/[A-ZMW]/.test(ch) ? 11 : /[il\.,'!\s]/.test(ch) ? 4 : 8), 0);
  const warnings: string[] = [];
  if (titleLength < 35) warnings.push("Title is shorter than recommended minimum (35 chars).");
  if (titleLength > 60) warnings.push("Title exceeds recommended max (60 chars).");
  if (descriptionLength < 70) warnings.push("Description is shorter than recommended minimum (70 chars).");
  if (descriptionLength > 155) warnings.push("Description exceeds recommended max (155 chars).");
  if (approxTitlePixels > 580) warnings.push("Title may truncate in desktop SERP due to pixel width.");

  return [
    "Google Preview",
    url,
    title,
    `${description}${description.endsWith(".") ? "" : "..."}`,
    "",
    `Title length: ${titleLength}`,
    `Description length: ${descriptionLength}`,
    `Approx title pixels: ${approxTitlePixels}`,
    `Warnings: ${warnings.length ? warnings.join(" | ") : "None"}`,
  ].join("\n");
}

function runRobotsTxt(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const base = safeCanonicalUrl(primary || pickOption(options, ["url"], "https://example.com/"), "https://example.com/");
  const origin = new URL(base).origin;
  const disallow = pickOption(options, ["disallow"], "/admin/|/internal/")
    .split("|")
    .map((value) => value.trim())
    .filter(Boolean);
  const allow = pickOption(options, ["allow"], "/")
    .split("|")
    .map((value) => value.trim())
    .filter(Boolean);
  const bot = pickOption(options, ["bot", "user-agent"], "*");
  const crawlDelay = pickOption(options, ["crawl-delay", "delay"]);

  const lines = [`User-agent: ${bot}`];
  for (const path of allow) lines.push(`Allow: ${path}`);
  for (const path of disallow) lines.push(`Disallow: ${path}`);
  if (crawlDelay) lines.push(`Crawl-delay: ${crawlDelay}`);

  return [
    ...lines,
    "",
    `Sitemap: ${origin}/sitemap.xml`,
  ].join("\n");
}

function runOpenGraph(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const title = primary || pickOption(options, ["title"], "Your OG title");
  const description = pickOption(options, ["description", "desc"], "OG description");
  const url = ensureAbsoluteUrl(pickOption(options, ["url"], "https://example.com/"));
  const image = ensureAbsoluteUrl(pickOption(options, ["image"], "https://example.com/og-image.png"));
  const type = pickOption(options, ["type"], "website");

  return [
    `<meta property="og:title" content="${escapeHtmlAttribute(title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttribute(description)}" />`,
    `<meta property="og:type" content="${escapeHtmlAttribute(type)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttribute(url)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttribute(image)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ].join("\n");
}

function runMetaTags(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const title = primary || pickOption(options, ["title"], "SEO Title");
  const description = pickOption(options, ["description", "desc"], "SEO description");
  const canonical = ensureAbsoluteUrl(pickOption(options, ["canonical", "url"], "https://example.com/"));
  const robots = pickOption(options, ["robots"], "index,follow");

  return [
    `<title>${escapeHtmlAttribute(title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttribute(description)}" />`,
    `<meta name="robots" content="${escapeHtmlAttribute(robots)}" />`,
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<link rel="canonical" href="${escapeHtmlAttribute(canonical)}" />`,
  ].join("\n");
}

function runHreflang(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const domain = safeCanonicalUrl(pickOption(options, ["url"], secondary), "https://example.com/");
  const origin = new URL(domain).origin;
  const mappings = lineList(primary)
    .map((line) => line.split(/[,\|]/).map((value) => value.trim()))
    .map(([locale, path]) => ({ locale, path }))
    .filter((mapping) => mapping.locale && mapping.path);

  if (!mappings.length) {
    return [
      `<link rel="alternate" hreflang="en" href="${origin}/en" />`,
      `<link rel="alternate" hreflang="en-us" href="${origin}/us" />`,
      `<link rel="alternate" hreflang="en-in" href="${origin}/in" />`,
      `<link rel="alternate" hreflang="x-default" href="${origin}/" />`,
    ].join("\n");
  }

  const tags = mappings.map((mapping) => {
    const href = mapping.path.startsWith("http")
      ? ensureAbsoluteUrl(mapping.path)
      : `${origin}/${mapping.path.replace(/^\//, "")}`;
    return `<link rel="alternate" hreflang="${mapping.locale.toLowerCase()}" href="${href}" />`;
  });
  if (!tags.some((tag) => tag.includes('hreflang="x-default"'))) {
    tags.push(`<link rel="alternate" hreflang="x-default" href="${origin}/" />`);
  }
  return tags.join("\n");
}

function runKeywordDensity(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const words = tokenize(primary);
  const keyword = pickOption(options, ["keyword"], secondary || words[0] || "seo").toLowerCase();
  const hits = words.filter((value) => value === keyword).length;
  const density = words.length ? Number(((hits / words.length) * 100).toFixed(2)) : 0;
  const filtered = words.filter((word) => word.length > 2 && !STOP_WORDS.has(word));
  const topKeywords = Array.from(countMap(filtered).entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({
      keyword: word,
      count,
      densityPercent: words.length ? Number(((count / words.length) * 100).toFixed(2)) : 0,
    }));

  const phraseInput = pickOption(options, ["phrases"], "");
  const phrases = phraseInput
    ? phraseInput.split("|").map((value) => value.trim().toLowerCase()).filter(Boolean)
    : secondary && !secondary.includes("=") && !secondary.includes(":")
      ? secondary.split(",").map((value) => value.trim().toLowerCase()).filter(Boolean)
      : [];

  const phraseStats = phrases.map((phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const count = (primary.match(regex) ?? []).length;
    return {
      phrase,
      count,
      densityPercent: words.length ? Number(((count / words.length) * 100).toFixed(2)) : 0,
    };
  });

  return toPrettyJson({
    keyword,
    hits,
    wordCount: words.length,
    densityPercent: density,
    topKeywords,
    phraseStats,
  });
}

function runRedirects(primary: string, secondary: string): string {
  const rows = lineList(primary);
  const options = parseSecondaryOptions(secondary);
  const formatRaw = pickOption(options, ["format"], secondary).toLowerCase();
  const format: "apache" | "nginx" | "netlify" | "vercel" | "csv" =
    formatRaw === "apache" || formatRaw === "netlify" || formatRaw === "vercel" || formatRaw === "csv"
      ? formatRaw
      : "nginx";
  const defaultStatus = pickOption(options, ["status", "code"], "301");

  if (!rows.length) {
    throw new Error("Provide at least one redirect line in the format /from,/to.");
  }

  return rows
    .map((row) => {
      const normalized = row.replace(/\s*->\s*/g, ",");
      const [fromRaw, toRaw, statusRaw] = normalized.split(",").map((value) => value.trim());
      const from = fromRaw || "/old";
      const to = toRaw || "/new";
      const status = statusRaw || defaultStatus;

      if (format === "apache") return `Redirect ${status} ${from} ${to}`;
      if (format === "netlify") return `${from} ${to} ${status}!`;
      if (format === "vercel") return `${from} -> ${to} ${status}`;
      if (format === "csv") return `${from},${to},${status}`;
      return `rewrite ^${from.replace(/\/$/, "")}$ ${to} ${status === "301" ? "permanent" : "redirect"};`;
    })
    .join("\n");
}

function runSitemap(primary: string): string {
  type SitemapEntry = {
    loc: string;
    lastmod?: string;
    changefreq: string;
    priority: string;
  };

  const urls = lineList(primary);
  if (!urls.length) {
    throw new Error("Provide at least one URL for the sitemap.");
  }

  const dedup = new Set<string>();
  const entries = urls
    .map((line) => line.split("|").map((value) => value.trim()))
    .map(([url, lastmod, changefreq, priority]) => {
      const loc = ensureAbsoluteUrl(url);
      if (dedup.has(loc)) return null;
      dedup.add(loc);

      const validChangefreq = /^(always|hourly|daily|weekly|monthly|yearly|never)$/i.test(changefreq ?? "")
        ? (changefreq ?? "weekly").toLowerCase()
        : "weekly";
      const numericPriority = Number.parseFloat(priority ?? "0.7");
      const safePriority = Number.isFinite(numericPriority)
        ? Math.min(Math.max(numericPriority, 0), 1).toFixed(1)
        : "0.7";
      const normalizedLastmod = lastmod && /^\d{4}-\d{2}-\d{2}/.test(lastmod) ? lastmod : undefined;
      const baseEntry = {
        loc,
        changefreq: validChangefreq,
        priority: safePriority,
      };
      return normalizedLastmod
        ? { ...baseEntry, lastmod: normalizedLastmod }
        : baseEntry;
    })
    .filter((entry): entry is SitemapEntry => entry !== null);

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map((entry) => {
      const lines = [`  <url>`, `    <loc>${entry.loc}</loc>`];
      if (entry.lastmod) lines.push(`    <lastmod>${entry.lastmod}</lastmod>`);
      lines.push(`    <changefreq>${entry.changefreq}</changefreq>`);
      lines.push(`    <priority>${entry.priority}</priority>`);
      lines.push("  </url>");
      return lines.join("\n");
    }),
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
    ...domains.map((domain) => {
      if (domain.startsWith("#") || domain.startsWith("domain:")) return domain;
      try {
        if (domain.includes("/")) {
          const parsed = new URL(domain.startsWith("http") ? domain : `https://${domain}`);
          return `domain:${parsed.hostname}`;
        }
      } catch {
        // Keep plain domain fallback.
      }
      return `domain:${domain.replace(/^https?:\/\//i, "").replace(/\/.*$/, "")}`;
    }),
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
  const paragraphs = primary
    .split(/\n{2,}/)
    .map((segment) => segment.trim())
    .filter(Boolean).length;
  const readingMinutes = Number((words.length / 220).toFixed(2));
  const speakingMinutes = Number((words.length / 130).toFixed(2));
  const avgWordsPerSentence = sentences ? Number((words.length / sentences).toFixed(2)) : 0;

  const syllables = words.reduce((sum, word) => sum + estimateSyllables(word), 0);
  const fleschReadingEase = sentences && words.length
    ? Number((206.835 - 1.015 * (words.length / sentences) - 84.6 * (syllables / words.length)).toFixed(2))
    : 0;

  return toPrettyJson({
    words: words.length,
    characters: chars,
    charactersNoSpaces: charsNoSpace,
    sentences,
    paragraphs,
    avgWordsPerSentence,
    speakingMinutes,
    fleschReadingEase,
    readingMinutes,
  });
}

function runUtmBuilder(primary: string, secondary: string): string {
  const options = parseSecondaryOptions(secondary);
  const base = ensureAbsoluteUrl(primary || pickOption(options, ["url"], "https://example.com/"));
  const campaign = pickOption(options, ["campaign", "utm_campaign"], secondary || "spring-launch");
  const source = pickOption(options, ["source", "utm_source"], "newsletter");
  const medium = pickOption(options, ["medium", "utm_medium"], "email");
  const term = pickOption(options, ["term", "utm_term"]);
  const content = pickOption(options, ["content", "utm_content"]);

  const params = new URLSearchParams();
  params.set("utm_source", source);
  params.set("utm_medium", medium);
  params.set("utm_campaign", campaign);
  if (term) params.set("utm_term", term);
  if (content) params.set("utm_content", content);
  const finalUrl = `${base}${base.includes("?") ? "&" : "?"}${params.toString()}`;

  return [
    finalUrl,
    "",
    toPrettyJson({
      utm_source: source,
      utm_medium: medium,
      utm_campaign: campaign,
      utm_term: term || undefined,
      utm_content: content || undefined,
    }),
  ].join("\n");
}

function runChecklist(): string {
  return [
    "## Technical SEO",
    "[ ] Add canonical and robots directives",
    "[ ] Validate structured data",
    "[ ] Optimize Core Web Vitals",
    "[ ] Generate and submit sitemap.xml",
    "[ ] Configure redirects and fix broken links",
    "",
    "## On-Page SEO",
    "[ ] Add unique title and meta description",
    "[ ] Ensure one H1 and proper heading hierarchy",
    "[ ] Add descriptive internal links for key pages",
    "[ ] Improve content depth and keyword relevance",
    "",
    "## Distribution and Monitoring",
    "[ ] Add Open Graph and Twitter cards",
    "[ ] Monitor rankings and crawl diagnostics weekly",
    "[ ] Track conversions and UTM campaign performance",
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
  else if (slug === "robots-txt") output = runRobotsTxt(primary, secondary);
  else if (slug === "open-graph") output = runOpenGraph(primary, secondary);
  else if (slug === "meta-tags") output = runMetaTags(primary, secondary);
  else if (slug === "hreflang") output = runHreflang(primary, secondary);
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
