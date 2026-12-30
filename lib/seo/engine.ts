import { randomUUID } from "node:crypto";
import type { CheerioAPI } from "cheerio";
import type { AuditReport, CheckCategory, CheckResult, Severity } from "@/lib/contracts";
import { env } from "@/lib/env";
import { parseHtml, readText } from "@/lib/seo/parse-html";
import { fetchPsiMetrics, type PsiSnapshot } from "@/lib/seo/psi";
import { AI_CRAWLERS, robotsRules, sitemapsIn } from "@/lib/seo/robots";
import { normalizeUrl, safeFetch } from "@/lib/url";

/** What a page's site says about crawling. Fetched once per site. */
export type SiteFiles = { robotsTxt?: string; sitemapUrl?: string };

export type FetchedPage = {
  html: string;
  /** The address that answered, after redirects. */
  url: string;
  statusCode: number;
  contentType: string;
  robotsHeader: string;
  responseMs: number;
};

export type CrawlArtifacts = FetchedPage & { site: SiteFiles; psi?: PsiSnapshot };

function severityFromPenalty(penalty: number): Severity {
  if (penalty >= 8) return "CRITICAL";
  if (penalty >= 3) return "WARNING";
  return "GOOD";
}

function check(
  key: string,
  category: CheckCategory,
  title: string,
  description: string,
  recommendation: string,
  penalty: number,
  evidence?: string[],
): CheckResult {
  return {
    key,
    category,
    severity: severityFromPenalty(penalty),
    scoreImpact: penalty,
    title,
    description,
    recommendation,
    evidence,
  };
}

const headers = { "User-Agent": `Mozilla/5.0 (compatible; MySeoAudit/1.0; +${env.appUrl})` };

/** Fetches a page. `statusCode` can be an error: callers decide what that means. */
export async function fetchPage(url: string, timeoutMs = 20_000): Promise<FetchedPage> {
  const start = Date.now();
  const { response, url: finalUrl } = await safeFetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(timeoutMs),
    headers: { ...headers, Accept: "text/html,application/xhtml+xml" },
  });
  const contentType = response.headers.get("content-type") ?? "";
  const readable = response.ok && isHtml(contentType);
  if (!readable) await response.body?.cancel().catch(() => {});
  return {
    html: readable ? await readText(response) : "",
    url: finalUrl,
    statusCode: response.status,
    contentType,
    robotsHeader: response.headers.get("x-robots-tag") ?? "",
    responseMs: Date.now() - start,
  };
}

const isHtml = (contentType: string) => !contentType || /html/i.test(contentType);

/** Why a page can't be audited, or undefined when it can. An error page's own tags say nothing about the real page. */
export function unreadable({ statusCode, contentType }: Pick<FetchedPage, "statusCode" | "contentType">): string | undefined {
  if (statusCode === 404 || statusCode === 410) return `There is no page at this address (status ${statusCode}).`;
  if (statusCode === 401 || statusCode === 403 || statusCode === 429) return `The site refused our visit (status ${statusCode}). It may block automated visitors.`;
  if (statusCode < 200 || statusCode >= 300) return `The site answered with an error (status ${statusCode}).`;
  if (!isHtml(contentType)) return `This address isn't a web page. It is ${contentType.split(";")[0]}.`;
}

/** Text of a small public file, or undefined when it isn't there. */
export async function fetchText(url: string): Promise<string | undefined> {
  try {
    const { response } = await safeFetch(url, { cache: "no-store", signal: AbortSignal.timeout(8_000), headers });
    if (response.ok) return await readText(response);
    await response.body?.cancel();
  } catch {
    // Missing and unreachable mean the same here
  }
}

export async function fetchSiteFiles(origin: string): Promise<SiteFiles> {
  const [robots, sitemap] = await Promise.all([fetchText(`${origin}/robots.txt`), fetchText(`${origin}/sitemap.xml`)]);
  // Some sites answer every address with their home page
  const robotsTxt = robots !== undefined && !/^\s*</.test(robots) ? robots : undefined;
  const isSitemap = sitemap !== undefined && /<(urlset|sitemapindex)[\s>]/i.test(sitemap.slice(0, 5_000));
  return { robotsTxt, sitemapUrl: sitemapsIn(robotsTxt ?? "")[0] ?? (isSitemap ? `${origin}/sitemap.xml` : undefined) };
}

export async function crawlUrl(inputUrl: string): Promise<CrawlArtifacts> {
  const requested = normalizeUrl(inputUrl);
  const page = await fetchPage(requested);
  const problem = unreadable(page);
  if (problem) throw new Error(problem);
  const [site, psi] = await Promise.all([fetchSiteFiles(new URL(page.url).origin), fetchPsiMetrics(page.url)]);
  return { ...page, site, psi };
}

/** Words in any language, including those written without spaces. */
export function countWords(text: string): number {
  let count = 0;
  for (const { isWordLike } of new Intl.Segmenter(undefined, { granularity: "word" }).segment(text)) if (isWordLike) count += 1;
  return count;
}

export const pageText = ($: CheerioAPI) => {
  const body = $("body").clone();
  body.find("script, style, noscript, template").remove();
  return body.text().replace(/\s+/g, " ").trim();
};

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");
/** Ignores what usually doesn't change the page: protocol, www, query and the last slash. */
const samePage = (a: string, b: string) => host(a) === host(b) && new URL(a).pathname.replace(/\/$/, "") === new URL(b).pathname.replace(/\/$/, "");

/** The facts about a page that checks and site audits share. */
export function pageFacts($: CheerioAPI, page: FetchedPage) {
  const base = resolve($("base[href]").attr("href") ?? "", page.url) ?? page.url;
  const links = $("a[href]").toArray()
    .map((node) => $(node).attr("href")!.trim())
    .map((href) => (href.startsWith("#") ? undefined : resolve(href, base)))
    .filter((url): url is string => Boolean(url));
  const directives = [...$('meta[name="robots" i], meta[name="googlebot" i]').toArray().map((node) => $(node).attr("content") ?? ""), page.robotsHeader]
    .join(",").toLowerCase()
    .replace(/max-[a-z-]+ ?: ?[a-z0-9-]+/g, ""); // "max-image-preview:none" doesn't hide the page
  const canonical = $('link[rel="canonical"]').attr("href")?.trim() ?? "";
  return {
    title: $("head title").first().text().trim() || $("title").first().text().trim(),
    description: $('meta[name="description" i]').attr("content")?.trim() ?? "",
    noindex: /(^|[\s,:])(noindex|none)\b/.test(directives),
    canonical,
    canonicalUrl: canonical ? resolve(canonical, base) : undefined,
    internalLinks: links.filter((url) => host(url) === host(page.url)),
    externalLinks: links.filter((url) => host(url) !== host(page.url)),
  };
}

/** An http address without its #fragment, or undefined for mail links, scripts and broken addresses. */
export function resolve(href: string, base: string): string | undefined {
  try {
    const url = new URL(href, base);
    url.hash = "";
    return /^https?:$/.test(url.protocol) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** A few examples to show, with the number left out. */
const some = (items: string[], max = 10) => {
  const unique = [...new Set(items)];
  return unique.length > max ? [...unique.slice(0, max), `and ${unique.length - max} more`] : unique;
};

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[middle - 1] + sorted[middle]) / 2;
  return sorted[middle];
}

const VITALS = [
  ["lcp", "LCP performance", "s", 2.5, 4, 3, 7],
  ["cls", "CLS stability", "", 0.1, 0.25, 3, 6],
  ["inp", "INP responsiveness", "s", 0.2, 0.5, 2, 5],
  ["fcp", "FCP speed", "s", 1.8, 3, 2, 4],
  ["ttfb", "TTFB speed", "s", 0.8, 1.8, 2, 4],
] as const;

export function buildChecks(crawl: CrawlArtifacts, $ = parseHtml(crawl.html)): CheckResult[] {
  const checks: CheckResult[] = [];
  const words = countWords(pageText($));
  const { title, description: metaDescription, noindex, canonical, canonicalUrl, internalLinks, externalLinks } = pageFacts($, crawl);
  const path = new URL(crawl.url).pathname + new URL(crawl.url).search;
  const mayRead = robotsRules(crawl.site.robotsTxt ?? "");
  const blockedAi = AI_CRAWLERS.filter(([agent]) => !mayRead(agent, path));
  const h1s = $("h1");
  const headings = $("h1, h2, h3, h4, h5, h6");
  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() ?? "";
  const ogDescription = $('meta[property="og:description"]').attr("content")?.trim() ?? "";
  const ogImage = $('meta[property="og:image"]').attr("content")?.trim() ?? "";
  const twitterCard = $('meta[name="twitter:card"]').attr("content")?.trim() ?? "";
  const viewport = $('meta[name="viewport"]').attr("content")?.trim() ?? "";
  const lang = $("html").attr("lang")?.trim() ?? "";
  const charset = $("meta[charset]").attr("charset")?.trim()
    || /charset=["']?([\w-]+)/i.exec(`${crawl.contentType} ${$('meta[http-equiv="content-type" i]').attr("content") ?? ""}`)?.[1] || "";
  const favicon = $('link[rel*="icon"]').attr("href")?.trim() ?? "";
  const scriptsLdJson = $('script[type="application/ld+json"]');
  const images = $("img");
  const source = (node: (typeof images)[number]) => ($(node).attr("src") ?? $(node).attr("data-src") ?? "An image with no address").slice(0, 200);
  // alt="" marks a decorative picture on purpose; only a missing attribute is a mistake
  const withoutAlt = images.toArray().filter((node) => $(node).attr("alt") === undefined);
  // The first pictures are usually on screen already, where lazy loading slows the page down
  const eager = images.toArray().slice(3).filter((node) => $(node).attr("loading")?.toLowerCase() !== "lazy");

  const headingLevels = headings.toArray().map((node) => ({ level: Number(node.tagName.slice(1)), text: $(node).text().replace(/\s+/g, " ").trim().slice(0, 100) }));
  const jumps = headingLevels.flatMap(({ level, text }, i) => (i > 0 && level - headingLevels[i - 1].level > 1 ? [`H${headingLevels[i - 1].level} to H${level}: ${text}`] : []));

  const paragraphLens = $("p")
    .toArray()
    .map((n) => $(n).text().trim().split(/\s+/).filter(Boolean).length)
    .filter(Boolean);

  checks.push(
    check(
      "title_exists",
      "meta",
      "Title tag present",
      title ? `Title found: ${title}` : "No title tag found.",
      "Add a unique descriptive <title> tag.",
      title ? 0 : 10,
      title ? [title] : undefined,
    ),
  );

  checks.push(
    check(
      "title_length",
      "meta",
      "Title length optimized",
      `Title length is ${title.length} characters.`,
      "Keep title between 35 and 60 characters.",
      title.length >= 35 && title.length <= 60 ? 0 : 4,
      [String(title.length)],
    ),
  );

  checks.push(
    check(
      "meta_description_exists",
      "meta",
      "Meta description present",
      metaDescription ? "Meta description found." : "Meta description is missing.",
      "Add a compelling meta description.",
      metaDescription ? 0 : 8,
      metaDescription ? [metaDescription] : undefined,
    ),
  );

  checks.push(
    check(
      "meta_description_length",
      "meta",
      "Meta description length optimized",
      `Meta description length is ${metaDescription.length}.`,
      "Target 70-160 characters so Google can show all of it.",
      metaDescription.length >= 70 && metaDescription.length <= 160 ? 0 : 3,
      [String(metaDescription.length)],
    ),
  );

  checks.push(
    check(
      "h1_exists",
      "content",
      "Primary H1 exists",
      `H1 count: ${h1s.length}.`,
      "Add one primary H1 heading.",
      h1s.length >= 1 ? 0 : 9,
    ),
  );

  checks.push(
    check(
      "h1_single",
      "content",
      "Single H1 used",
      `H1 count is ${h1s.length}.`,
      "Use exactly one H1 for clarity.",
      h1s.length === 1 ? 0 : 4,
      h1s.length > 1 ? some(h1s.toArray().map((node) => $(node).text().replace(/\s+/g, " ").trim())) : undefined,
    ),
  );

  checks.push(
    check(
      "heading_hierarchy",
      "content",
      "Heading hierarchy is logical",
      jumps.length === 0 ? "No heading level jumps found." : `Skipped a level ${jumps.length} ${jumps.length === 1 ? "time" : "times"}.`,
      "Avoid skipping heading levels (e.g., H2 to H4).",
      jumps.length === 0 ? 0 : 3,
      some(jumps),
    ),
  );

  checks.push(
    check(
      "canonical_exists",
      "technical",
      "Canonical URL declared",
      canonical ? `Canonical: ${canonical}` : "Canonical link missing.",
      "Add a canonical link tag to avoid duplicate content issues.",
      canonical ? 0 : 5,
      canonical ? [canonical] : undefined,
    ),
  );

  checks.push(
    check(
      "canonical_absolute",
      "technical",
      "Canonical URL is absolute",
      canonical ? "Canonical exists." : "No canonical to evaluate.",
      "Use an absolute canonical URL including protocol.",
      canonical && canonical.startsWith("http") ? 0 : canonical ? 2 : 0,
    ),
  );

  const canonicalAway = canonicalUrl && !samePage(canonicalUrl, crawl.url) ? canonicalUrl : undefined;
  const canonicalOffSite = canonicalAway && host(canonicalAway) !== host(crawl.url);
  checks.push(
    check(
      "canonical_target",
      "technical",
      "Canonical points to this page",
      !canonical ? "No canonical to evaluate."
        : !canonicalUrl ? "The canonical address isn't valid."
          : canonicalOffSite ? "The canonical points to another website, so Google may list that site instead."
            : canonicalAway ? "The canonical points to another page on this site." : "The canonical points here.",
      "Point the canonical at this page's own address, unless it is a copy.",
      !canonical || (canonicalUrl && !canonicalAway) ? 0 : canonicalOffSite || !canonicalUrl ? 8 : 3,
      canonicalAway ? [canonicalAway] : undefined,
    ),
  );

  checks.push(
    check(
      "indexable",
      "technical",
      "Page can appear in search",
      noindex ? "This page tells search engines not to list it." : "Nothing on the page keeps it out of search.",
      "Remove noindex if people should find this page in search.",
      noindex ? 20 : 0,
      noindex ? some([...$('meta[name="robots" i], meta[name="googlebot" i]').toArray().map((node) => $.html(node)), ...(crawl.robotsHeader ? [`X-Robots-Tag: ${crawl.robotsHeader}`] : [])]) : undefined,
    ),
  );

  checks.push(
    check(
      "crawlable",
      "technical",
      "Google may read the page",
      mayRead("Googlebot", path) ? "robots.txt lets Google in." : "robots.txt blocks Google from this page.",
      "Allow this address for Googlebot in robots.txt.",
      mayRead("Googlebot", path) ? 0 : 20,
    ),
  );

  checks.push(
    check(
      "ai_crawlers",
      "technical",
      "AI search may read the page",
      blockedAi.length ? `robots.txt blocks ${blockedAi.map(([, name]) => name).join(", ")}.` : "ChatGPT, Claude and Perplexity may read this page.",
      "Allow AI search crawlers in robots.txt if you want AI answers to quote you.",
      blockedAi.length ? 2 : 0,
      blockedAi.map(([agent]) => agent),
    ),
  );

  checks.push(
    check(
      "open_graph_title",
      "social",
      "Open Graph title present",
      ogTitle ? "OG title found." : "OG title missing.",
      "Set og:title for share previews.",
      ogTitle ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "open_graph_description",
      "social",
      "Open Graph description present",
      ogDescription ? "OG description found." : "OG description missing.",
      "Set og:description for social CTR.",
      ogDescription ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "open_graph_image",
      "social",
      "Open Graph image present",
      ogImage ? `OG image: ${ogImage}` : "OG image missing.",
      "Add og:image with a share-optimized asset.",
      ogImage ? 0 : 3,
    ),
  );

  checks.push(
    check(
      "twitter_card",
      "social",
      "Twitter card meta set",
      twitterCard ? `Twitter card: ${twitterCard}` : "Twitter card missing.",
      "Add twitter:card metadata for better social rendering.",
      twitterCard ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "viewport",
      "technical",
      "Viewport meta present",
      viewport ? `Viewport tag present.` : "Viewport tag missing.",
      "Include mobile viewport meta tag.",
      viewport ? 0 : 6,
    ),
  );

  checks.push(
    check(
      "html_lang",
      "accessibility",
      "HTML lang attribute set",
      lang ? `Lang: ${lang}` : "Missing html lang attribute.",
      "Set <html lang=\"en\"> or appropriate locale.",
      lang ? 0 : 4,
      lang ? [lang] : undefined,
    ),
  );

  checks.push(
    check(
      "charset_utf8",
      "technical",
      "UTF-8 charset declared",
      charset ? `Charset: ${charset}` : "No charset declared.",
      "Declare UTF-8 character encoding.",
      charset.toLowerCase() === "utf-8" ? 0 : charset ? 1 : 3,
      charset ? [charset] : undefined,
    ),
  );

  checks.push(
    check(
      "favicon",
      "technical",
      "Favicon configured",
      favicon ? "Favicon link found." : "No favicon detected.",
      "Add site favicon links in head.",
      favicon ? 0 : 1,
    ),
  );

  checks.push(
    check(
      "images_alt",
      "accessibility",
      "Image alt text coverage",
      withoutAlt.length === 0 ? "No image is missing alt text." : `${withoutAlt.length} ${withoutAlt.length === 1 ? "image has" : "images have"} no alt text.`,
      "Describe each image in its alt text. Use alt=\"\" for decoration.",
      withoutAlt.length === 0 ? 0 : withoutAlt.length >= 3 ? 6 : 3,
      some(withoutAlt.map(source)),
    ),
  );

  checks.push(
    check(
      "images_lazy",
      "performance",
      "Images below the fold load lazily",
      eager.length === 0 ? "Images further down load when needed." : `${eager.length} ${eager.length === 1 ? "image" : "images"} further down ${eager.length === 1 ? "loads" : "load"} right away.`,
      "Add loading=\"lazy\" to images below the first screen.",
      eager.length === 0 ? 0 : eager.length >= 3 ? 4 : 2,
      some(eager.map(source)),
    ),
  );

  checks.push(
    check(
      "internal_links",
      "content",
      "Internal linking present",
      `Detected ${internalLinks.length} internal links.`,
      "Add contextual internal links to key pages.",
      internalLinks.length >= 3 ? 0 : 3,
    ),
  );

  checks.push(
    check(
      "external_links",
      "content",
      "External references present",
      `Detected ${externalLinks.length} external links.`,
      "Link to trusted external references where helpful.",
      externalLinks.length >= 1 ? 0 : 1,
    ),
  );

  checks.push(
    check(
      "schema_jsonld",
      "technical",
      "Structured data detected",
      scriptsLdJson.length > 0 ? `Found ${scriptsLdJson.length} JSON-LD script tags.` : "No JSON-LD schema found.",
      "Add relevant JSON-LD schema markup.",
      scriptsLdJson.length > 0 ? 0 : 4,
      [String(scriptsLdJson.length)],
    ),
  );

  checks.push(
    check(
      "robots_txt",
      "technical",
      "robots.txt found",
      crawl.site.robotsTxt !== undefined ? "robots.txt found." : "No robots.txt found.",
      "Publish a robots.txt file at site root.",
      crawl.site.robotsTxt !== undefined ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "sitemap_xml",
      "technical",
      "XML sitemap found",
      crawl.site.sitemapUrl ? `Sitemap found: ${crawl.site.sitemapUrl}` : "No sitemap found.",
      "Publish an XML sitemap and link to it from robots.txt.",
      crawl.site.sitemapUrl ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "https",
      "technical",
      "Site uses HTTPS",
      crawl.url.startsWith("https://") ? "HTTPS detected." : "Page is not served over HTTPS.",
      "Use HTTPS across all pages.",
      crawl.url.startsWith("https://") ? 0 : 10,
    ),
  );

  checks.push(
    check(
      "doctype",
      "technical",
      "HTML5 doctype present",
      /^\s*<!doctype html>/i.test(crawl.html) ? "DOCTYPE html detected." : "DOCTYPE declaration missing.",
      "Add <!DOCTYPE html> at top of HTML.",
      /^\s*<!doctype html>/i.test(crawl.html) ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "url_length",
      "technical",
      "URL length is concise",
      `URL length is ${crawl.url.length} characters.`,
      "Keep URLs shorter than 115 characters where possible.",
      crawl.url.length <= 115 ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "query_params",
      "technical",
      "URL query complexity",
      new URL(crawl.url).search ? "Query parameters detected." : "No query params detected.",
      "Minimize unnecessary URL query parameters for indexable pages.",
      new URL(crawl.url).search ? 1 : 0,
    ),
  );

  checks.push(
    check(
      "word_count",
      "content",
      "Content depth",
      `Estimated word count: ${words}.`,
      "Aim for sufficient depth and topical completeness.",
      words >= 300 ? 0 : words < 120 ? 6 : 3,
      [String(words)],
    ),
  );

  checks.push(
    check(
      "paragraph_balance",
      "content",
      "Paragraph readability",
      paragraphLens.length ? `Median paragraph length: ${Math.round(median(paragraphLens))} words.` : "No paragraph tags detected.",
      "Use readable paragraph lengths, usually 40-90 words.",
      paragraphLens.length === 0 ? 2 : 0,
    ),
  );

  checks.push(
    check(
      "response_status",
      "technical",
      "Page answers normally",
      `Status code: ${crawl.statusCode}.`,
      "Ensure pages return 200 status for indexable URLs.",
      crawl.statusCode === 200 ? 0 : 8,
    ),
  );

  checks.push(
    check(
      "response_time",
      "performance",
      "Response time",
      `Server response measured at ${crawl.responseMs}ms.`,
      "Optimize backend and caching for faster response.",
      crawl.responseMs <= 1200 ? 0 : crawl.responseMs <= 2500 ? 2 : 5,
      [String(crawl.responseMs)],
    ),
  );

  // [key, name, unit, good up to, poor above, points when slow, points when poor]
  for (const [key, name, unit, good, poor, slow, bad] of VITALS) {
    const value = crawl.psi?.[key];
    // No data isn't a fault, so there is nothing to check
    if (value === undefined) continue;
    checks.push(
      check(
        `vitals_${key}`,
        "performance",
        name,
        `${key.toUpperCase()} on phones: ${value.toFixed(2)}${unit}`,
        `Keep ${key.toUpperCase()} at ${good}${unit} or less.`,
        value <= good ? 0 : value <= poor ? slow : bad,
      ),
    );
  }

  return checks;
}

function categoryScores(checks: CheckResult[]): Record<CheckCategory, number> {
  const categories: CheckCategory[] = ["meta", "content", "technical", "performance", "accessibility", "social"];
  const result: Record<CheckCategory, number> = {
    meta: 100,
    content: 100,
    technical: 100,
    performance: 100,
    accessibility: 100,
    social: 100,
  };

  for (const category of categories) {
    const subset = checks.filter((checkResult) => checkResult.category === category);
    const penalty = subset.reduce((sum, c) => sum + c.scoreImpact, 0);
    result[category] = Math.max(0, 100 - penalty);
  }

  return result;
}

export function scoreChecks(checks: CheckResult[]) {
  const summary = { critical: 0, warnings: 0, passed: 0 };
  for (const { severity } of checks) summary[severity === "CRITICAL" ? "critical" : severity === "WARNING" ? "warnings" : "passed"] += 1;
  return { overallScore: Math.max(0, 100 - checks.reduce((sum, { scoreImpact }) => sum + scoreImpact, 0)), summary };
}

/** Never throws: a page that can't be audited comes back as a FAILED report with the reason. */
export async function runAudit(inputUrl: string, userId: string): Promise<AuditReport> {
  const scanId = randomUUID();
  try {
    const crawl = await crawlUrl(inputUrl);
    const checks = buildChecks(crawl);
    const { overallScore, summary } = scoreChecks(checks);

    return {
      scanId,
      userId,
      url: inputUrl,
      normalizedUrl: crawl.url,
      overallScore,
      completedAt: Date.now(),
      status: "COMPLETED",
      checks,
      categoryScores: categoryScores(checks),
      summary,
      crawlMeta: {
        responseMs: crawl.responseMs,
        statusCode: crawl.statusCode,
        contentType: crawl.contentType,
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown scan error";
    return {
      scanId,
      userId,
      url: inputUrl,
      normalizedUrl: inputUrl,
      overallScore: 0,
      completedAt: Date.now(),
      status: "FAILED",
      checks: [
        {
          key: "scan_error",
          category: "technical",
          severity: "CRITICAL",
          scoreImpact: 100,
          title: "Scan failed",
          description: message,
          recommendation: "Verify URL reachability and retry the scan.",
          evidence: [message],
        },
      ],
      categoryScores: {
        meta: 0,
        content: 0,
        technical: 0,
        performance: 0,
        accessibility: 0,
        social: 0,
      },
      summary: {
        critical: 1,
        warnings: 0,
        passed: 0,
      },
      crawlMeta: {
        responseMs: 0,
        statusCode: 0,
        contentType: "",
      },
    };
  }
}
