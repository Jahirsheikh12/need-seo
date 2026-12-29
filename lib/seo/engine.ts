import { randomUUID } from "node:crypto";
import type { AuditReport, CheckCategory, CheckResult, Severity } from "@/lib/contracts";
import { parseHtml, readText } from "@/lib/seo/parse-html";
import { fetchPsiMetrics, type PsiSnapshot } from "@/lib/seo/psi";
import { fetchWithSafeRedirects, normalizeUrl } from "@/lib/url";

export type CrawlArtifacts = {
  html: string;
  statusCode: number;
  contentType: string;
  responseMs: number;
  normalizedUrl: string;
  robotsReachable: boolean;
  sitemapReachable: boolean;
  psi?: PsiSnapshot;
};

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

async function headReachable(url: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);
  try {
    const response = await fetchWithSafeRedirects(url, {
      method: "HEAD",
      headers: { "User-Agent": "my-seo-platform/1.0" },
      cache: "no-store",
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export async function crawlUrl(inputUrl: string): Promise<CrawlArtifacts> {
  const normalized = normalizeUrl(inputUrl);

  const start = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  let html: string;
  try {
    response = await fetchWithSafeRedirects(normalized, {
      method: "GET",
      cache: "no-store",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; MySeoAudit/1.0; +https://example.com/bot)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    html = await readText(response);
  } finally {
    clearTimeout(timeout);
  }

  const end = Date.now();
  const base = new URL(normalized);

  const [robotsReachable, sitemapReachable, psi] = await Promise.all([
    headReachable(`${base.origin}/robots.txt`),
    headReachable(`${base.origin}/sitemap.xml`),
    fetchPsiMetrics(normalized),
  ]);

  return {
    html,
    statusCode: response.status,
    contentType: response.headers.get("content-type") ?? "",
    responseMs: end - start,
    normalizedUrl: normalized,
    robotsReachable,
    sitemapReachable,
    psi,
  };
}

function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) return (sorted[middle - 1] + sorted[middle]) / 2;
  return sorted[middle];
}

function buildChecks(crawl: CrawlArtifacts): CheckResult[] {
  const checks: CheckResult[] = [];
  const $ = parseHtml(crawl.html);
  const pageText = $("body").text().replace(/\s+/g, " ").trim();
  const words = toWords(pageText);

  const title = $("title").first().text().trim();
  const metaDescription = $('meta[name="description"]').attr("content")?.trim() ?? "";
  const h1s = $("h1");
  const headings = $("h1, h2, h3, h4, h5, h6");
  const canonical = $('link[rel="canonical"]').attr("href")?.trim() ?? "";
  const robotsTag = $('meta[name="robots"]').attr("content")?.trim() ?? "";
  const ogTitle = $('meta[property="og:title"]').attr("content")?.trim() ?? "";
  const ogDescription = $('meta[property="og:description"]').attr("content")?.trim() ?? "";
  const ogImage = $('meta[property="og:image"]').attr("content")?.trim() ?? "";
  const twitterCard = $('meta[name="twitter:card"]').attr("content")?.trim() ?? "";
  const viewport = $('meta[name="viewport"]').attr("content")?.trim() ?? "";
  const lang = $("html").attr("lang")?.trim() ?? "";
  const charset = $('meta[charset]').attr("charset")?.trim() ?? "";
  const favicon = $('link[rel*="icon"]').attr("href")?.trim() ?? "";
  const scriptsLdJson = $('script[type="application/ld+json"]');
  const images = $("img");
  const links = $("a[href]");
  const internalLinks = links
    .toArray()
    .map((n) => $(n).attr("href") ?? "")
    .filter((href) => href.startsWith("/") || href.startsWith(crawl.normalizedUrl));
  const externalLinks = links
    .toArray()
    .map((n) => $(n).attr("href") ?? "")
    .filter((href) => href.startsWith("http") && !href.includes(new URL(crawl.normalizedUrl).hostname));

  const imageAltMissing = images.toArray().filter((n) => !$(n).attr("alt")?.trim()).length;
  const lazyMissing = images.toArray().filter((n) => $(n).attr("loading") !== "lazy").length;

  const headingLevels = headings
    .toArray()
    .map((n) => Number((n.tagName ?? "h6").replace("h", "")))
    .filter((v) => !Number.isNaN(v));
  const headingJumps = headingLevels.filter((v, i) => i > 0 && v - headingLevels[i - 1] > 1).length;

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
      "Keep title between 50 and 60 characters.",
      title.length >= 50 && title.length <= 60 ? 0 : 4,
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
      "Target 140-160 characters for best SERP display.",
      metaDescription.length >= 140 && metaDescription.length <= 160 ? 0 : 3,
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
    ),
  );

  checks.push(
    check(
      "heading_hierarchy",
      "content",
      "Heading hierarchy is logical",
      headingJumps === 0 ? "No heading level jumps found." : `Detected ${headingJumps} heading jumps.`,
      "Avoid skipping heading levels (e.g., H2 to H4).",
      headingJumps === 0 ? 0 : 3,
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

  checks.push(
    check(
      "meta_robots",
      "technical",
      "Robots meta tag present",
      robotsTag ? `Meta robots: ${robotsTag}` : "Meta robots is missing.",
      "Add a robots directive (e.g., index,follow).",
      robotsTag ? 0 : 2,
      robotsTag ? [robotsTag] : undefined,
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
      imageAltMissing === 0 ? "All images have alt text." : `${imageAltMissing} images are missing alt text.`,
      "Provide meaningful alt text for all informative images.",
      imageAltMissing === 0 ? 0 : imageAltMissing >= 3 ? 6 : 3,
      [String(imageAltMissing)],
    ),
  );

  checks.push(
    check(
      "images_lazy",
      "performance",
      "Images use lazy loading",
      lazyMissing === 0 ? "All images marked lazy." : `${lazyMissing} images missing loading=lazy.`,
      "Enable lazy loading for below-the-fold images.",
      lazyMissing === 0 ? 0 : lazyMissing >= 3 ? 4 : 2,
      [String(lazyMissing)],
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
      "robots.txt reachable",
      crawl.robotsReachable ? "robots.txt is reachable." : "robots.txt not reachable.",
      "Publish a robots.txt file at site root.",
      crawl.robotsReachable ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "sitemap_xml",
      "technical",
      "sitemap.xml reachable",
      crawl.sitemapReachable ? "sitemap.xml is reachable." : "sitemap.xml not reachable.",
      "Publish a valid XML sitemap at site root.",
      crawl.sitemapReachable ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "https",
      "technical",
      "Site uses HTTPS",
      crawl.normalizedUrl.startsWith("https://") ? "HTTPS detected." : "Page is not served over HTTPS.",
      "Use HTTPS across all pages.",
      crawl.normalizedUrl.startsWith("https://") ? 0 : 10,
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
      `URL length is ${crawl.normalizedUrl.length} characters.`,
      "Keep URLs shorter than 115 characters where possible.",
      crawl.normalizedUrl.length <= 115 ? 0 : 2,
    ),
  );

  checks.push(
    check(
      "query_params",
      "technical",
      "URL query complexity",
      new URL(crawl.normalizedUrl).search ? "Query parameters detected." : "No query params detected.",
      "Minimize unnecessary URL query parameters for indexable pages.",
      new URL(crawl.normalizedUrl).search ? 1 : 0,
    ),
  );

  checks.push(
    check(
      "word_count",
      "content",
      "Content depth",
      `Estimated word count: ${words.length}.`,
      "Aim for sufficient depth and topical completeness.",
      words.length >= 300 ? 0 : words.length < 120 ? 6 : 3,
      [String(words.length)],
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
      "HTTP response status healthy",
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

  if (crawl.psi) {
    const { lcp, cls, inp, fcp, ttfb } = crawl.psi;

    checks.push(
      check(
        "vitals_lcp",
        "performance",
        "LCP performance",
        `LCP: ${lcp?.toFixed(2) ?? "n/a"}s`,
        "Target LCP under 2.5s.",
        typeof lcp === "number" ? (lcp <= 2.5 ? 0 : lcp <= 4 ? 3 : 7) : 1,
      ),
    );

    checks.push(
      check(
        "vitals_cls",
        "performance",
        "CLS stability",
        `CLS: ${typeof cls === "number" ? cls.toFixed(3) : "n/a"}`,
        "Keep CLS under 0.1.",
        typeof cls === "number" ? (cls <= 0.1 ? 0 : cls <= 0.25 ? 3 : 6) : 1,
      ),
    );

    checks.push(
      check(
        "vitals_inp",
        "performance",
        "INP responsiveness",
        `INP: ${inp?.toFixed(2) ?? "n/a"}s`,
        "Keep INP under 0.2s.",
        typeof inp === "number" ? (inp <= 0.2 ? 0 : inp <= 0.5 ? 2 : 5) : 1,
      ),
    );

    checks.push(
      check(
        "vitals_fcp",
        "performance",
        "FCP speed",
        `FCP: ${fcp?.toFixed(2) ?? "n/a"}s`,
        "Keep FCP under 1.8s.",
        typeof fcp === "number" ? (fcp <= 1.8 ? 0 : fcp <= 3 ? 2 : 4) : 1,
      ),
    );

    checks.push(
      check(
        "vitals_ttfb",
        "performance",
        "TTFB speed",
        `TTFB: ${ttfb?.toFixed(2) ?? "n/a"}s`,
        "Keep TTFB under 0.8s.",
        typeof ttfb === "number" ? (ttfb <= 0.8 ? 0 : ttfb <= 1.8 ? 2 : 4) : 1,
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

export async function runAudit(inputUrl: string, userId: string): Promise<AuditReport> {
  const scanId = randomUUID();
  try {
    const crawl = await crawlUrl(inputUrl);
    const checks = buildChecks(crawl);
    const penalty = checks.reduce((sum, checkResult) => sum + checkResult.scoreImpact, 0);
    const overallScore = Math.max(0, 100 - penalty);

    const summary = checks.reduce(
      (acc, current) => {
        if (current.severity === "CRITICAL") acc.critical += 1;
        else if (current.severity === "WARNING") acc.warnings += 1;
        else acc.passed += 1;
        return acc;
      },
      { critical: 0, warnings: 0, passed: 0 },
    );

    return {
      scanId,
      userId,
      url: inputUrl,
      normalizedUrl: crawl.normalizedUrl,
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
