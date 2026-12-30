import type { SitePage, SiteReport } from "@/lib/contracts";
import { buildChecks, fetchPage, fetchSiteFiles, fetchText, pageFacts, resolve, scoreChecks, unreadable } from "@/lib/seo/engine";
import { parseHtml } from "@/lib/seo/parse-html";
import { robotsRules, sitemapsIn } from "@/lib/seo/robots";

const PARALLEL = 5;
const MAX_SITEMAPS = 20;
const MAX_LISTED = 5_000;
const FILES = /\.(pdf|jpe?g|png|gif|webp|avif|svg|ico|css|m?js|json|xml|rss|txt|zip|gz|dmg|exe|mp[34]|mov|webm|woff2?|docx?|xlsx?|pptx?|csv)$/i;

const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");

/** One spelling per page: no fragment, no tracking tags. */
function tidy(address: string): string {
  const url = new URL(address);
  url.hash = "";
  for (const key of [...url.searchParams.keys()]) if (/^(utm_|gclid$|fbclid$)/i.test(key)) url.searchParams.delete(key);
  return url.toString();
}

const locations = (xml: string) => [...xml.matchAll(/<loc>([^<]*)</gi)].map(([, url]) => url.replace(/&amp;/g, "&").trim());

/** Every page the sitemap lists, following an index one level down. */
async function sitemapPages(files: string[], base: string): Promise<string[]> {
  const pages: string[] = [];
  const queue = files.slice(0, MAX_SITEMAPS);
  const read = new Set<string>();
  while (queue.length && read.size < MAX_SITEMAPS && pages.length < MAX_LISTED) {
    const file = resolve(queue.shift()!, base);
    if (!file || read.has(file)) continue;
    read.add(file);
    const xml = (await fetchText(file)) ?? "";
    (/<sitemapindex[\s>]/i.test(xml.slice(0, 5_000)) ? queue : pages).push(...locations(xml));
  }
  return pages.slice(0, MAX_LISTED);
}

type Read = SitePage & { links: Set<string>; canonicalElsewhere: boolean };

/** Reads a site from its home page, its links and its sitemap. Throws when the first page can't be opened. */
export async function auditSite(startUrl: string, maxPages: number, timeLimitMs = 5 * 60_000): Promise<{ score: number; report: SiteReport }> {
  const stopAt = Date.now() + timeLimitMs;
  const first = await fetchPage(startUrl);
  const problem = unreadable(first);
  if (problem) throw new Error(problem);

  const home = tidy(first.url);
  const site = await fetchSiteFiles(new URL(home).origin);
  const listed = sitemapsIn(site.robotsTxt ?? "");
  const inSitemap = new Set(
    (await sitemapPages(listed.length ? listed : site.sitemapUrl ? [site.sitemapUrl] : [], home))
      .map((url) => resolve(url, home))
      .filter((url): url is string => Boolean(url) && host(url!) === host(home))
      .map(tidy),
  );

  const mayRead = robotsRules(site.robotsTxt ?? "");
  const wanted = (url: string) => {
    const { pathname, search } = new URL(url);
    return host(url) === host(home) && !FILES.test(pathname) && mayRead("MySeoAudit", pathname + search);
  };

  const pages = new Map<string, Read>();
  const movedTo = new Map<string, string>();
  const errors = new Map<string, number>();
  const queue: string[] = [];
  const later = [...inSitemap].filter(wanted); // links first: they lead to the pages that matter most
  const seen = new Set([home, tidy(startUrl)]);
  let fetched = 1;
  let skipped = 0;

  const read = (page: Awaited<ReturnType<typeof fetchPage>>, url: string) => {
    if (pages.has(url)) return;
    const $ = parseHtml(page.html);
    const facts = pageFacts($, page);
    const checks = buildChecks({ ...page, site }, $);
    const links = new Set(facts.internalLinks.map(tidy));
    pages.set(url, {
      url,
      status: page.statusCode,
      score: scoreChecks(checks).overallScore,
      title: facts.title,
      description: facts.description,
      noindex: facts.noindex,
      critical: checks.filter(({ severity }) => severity === "CRITICAL").map(({ key }) => key),
      linksIn: 0,
      links,
      canonicalElsewhere: Boolean(facts.canonicalUrl && tidy(facts.canonicalUrl).replace(/\/$/, "") !== url.replace(/\/$/, "")),
    });
    for (const link of links) {
      if (seen.has(link) || !wanted(link)) continue;
      seen.add(link);
      queue.push(link);
    }
  };

  const next = () => {
    if (fetched >= maxPages || Date.now() > stopAt) return undefined;
    while (queue.length || later.length) {
      const fromQueue = queue.length > 0;
      const url = (fromQueue ? queue : later).shift()!;
      if (!fromQueue && seen.has(url)) continue;
      seen.add(url);
      fetched += 1;
      return url;
    }
  };

  const visit = async (url: string) => {
    try {
      const page = await fetchPage(url, 15_000);
      const finalUrl = tidy(page.url);
      if (finalUrl !== url) movedTo.set(url, finalUrl);
      if (host(finalUrl) !== host(home)) return;
      if ([404, 410].includes(page.statusCode) || page.statusCode >= 500) errors.set(url, page.statusCode);
      else if (!unreadable(page)) {
        seen.add(finalUrl);
        read(page, finalUrl);
      } else if (page.statusCode >= 400) skipped += 1;
    } catch {
      errors.set(url, 0);
    }
  };

  read(first, home);
  if (home !== tidy(startUrl)) movedTo.set(tidy(startUrl), home);
  // Rounds, not a free-running pool: a page read in one round adds links for the next
  for (;;) {
    const round: string[] = [];
    for (let url = next(); url; url = round.length < PARALLEL ? next() : undefined) round.push(url);
    if (!round.length) break;
    await Promise.all(round.map(visit));
  }

  // One bad moment shouldn't be reported as a broken page
  const again = [...errors].filter(([, status]) => status === 0 || status >= 500).slice(0, 20).map(([url]) => url);
  for (const url of again) {
    if (Date.now() > stopAt) break;
    errors.delete(url);
    await visit(url);
  }

  const from = new Map<string, string[]>();
  for (const page of pages.values()) {
    for (const link of page.links) {
      const target = movedTo.get(link) ?? link;
      if (target !== page.url && pages.has(target)) pages.get(target)!.linksIn += 1;
      if (errors.has(link)) from.set(link, [...(from.get(link) ?? []), page.url]);
    }
  }

  const unread = queue.length + later.filter((url) => !seen.has(url)).length + skipped;
  const all = [...pages.values()];
  const listedPages = new Set([...inSitemap].map((url) => movedTo.get(url) ?? url));
  // Copies that name another page as the original are meant to repeat it
  const originals = all.filter(({ noindex, canonicalElsewhere }) => !noindex && !canonicalElsewhere);
  const repeated = (field: "title" | "description") => {
    const groups = new Map<string, string[]>();
    for (const page of originals) if (page[field]) groups.set(page[field], [...(groups.get(page[field]) ?? []), page.url]);
    return [...groups].filter(([, urls]) => urls.length > 1).map(([text, urls]) => ({ text, urls }));
  };

  return {
    score: Math.round(all.reduce((sum, { score = 0 }) => sum + score, 0) / all.length),
    report: {
      url: home,
      pages: all.map(({ url, status, score, title, description, noindex, critical, linksIn }) => ({ url, status, score, title, description, noindex, critical, linksIn })).sort((a, b) => (a.score ?? 0) - (b.score ?? 0)),
      broken: [...errors].map(([url, status]) => ({ url, status, from: (from.get(url) ?? []).slice(0, 20) })),
      duplicateTitles: repeated("title"),
      duplicateDescriptions: repeated("description"),
      orphans: unread ? [] : all.filter(({ url, linksIn }) => url !== home && linksIn === 0 && listedPages.has(url)).map(({ url }) => url),
      hiddenInSitemap: all.filter(({ url, noindex }) => noindex && listedPages.has(url)).map(({ url }) => url),
      unread,
    },
  };
}

const PROBLEMS: Record<string, [broke: string, fixed: string]> = {
  title_exists: ["lost its title", "has a title again"],
  meta_description_exists: ["lost its description", "has a description now"],
  h1_exists: ["lost its main heading", "has a main heading now"],
  indexable: ["is now hidden from search", "can appear in search again"],
  crawlable: ["is now blocked in robots.txt", "is no longer blocked in robots.txt"],
  canonical_target: ["now names another website as the original", "names itself as the original again"],
  https: ["is no longer served over HTTPS", "is served over HTTPS now"],
};

export type SiteChanges = { worse: string[]; better: string[]; changed: string[] };

/** What happened on a site between two audits, in sentences. */
export function compareSites(before: { score: number; report: SiteReport }, after: { score: number; report: SiteReport }): SiteChanges {
  const changes: SiteChanges = { worse: [], better: [], changed: [] };
  if (before.score - after.score >= 5) changes.worse.push(`The site score fell from ${before.score} to ${after.score}.`);
  if (after.score - before.score >= 5) changes.better.push(`The site score rose from ${before.score} to ${after.score}.`);

  const wasBroken = new Set(before.report.broken.map(({ url }) => url));
  const isBroken = new Set(after.report.broken.map(({ url }) => url));
  for (const url of isBroken) if (!wasBroken.has(url)) changes.worse.push(`${url} no longer opens.`);

  const now = new Map(after.report.pages.map((page) => [page.url, page]));
  for (const url of wasBroken) if (now.has(url)) changes.better.push(`${url} opens again.`);
  for (const old of before.report.pages) {
    const page = now.get(old.url);
    if (!page) continue;
    for (const key of page.critical) if (!old.critical.includes(key)) changes.worse.push(`${page.url} ${PROBLEMS[key]?.[0] ?? "has a new critical problem"}.`);
    for (const key of old.critical) if (!page.critical.includes(key)) changes.better.push(`${page.url} ${PROBLEMS[key]?.[1] ?? "has one critical problem less"}.`);
    if (old.title && page.title && old.title !== page.title) changes.changed.push(`${page.url} changed its title from "${old.title}" to "${page.title}".`);
  }
  return changes;
}
