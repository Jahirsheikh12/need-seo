import { afterEach, describe, expect, it } from "bun:test";
import { countWords, runAudit } from "../../lib/seo/engine";
import { readPsi } from "../../lib/seo/psi";
import { robotsRules } from "../../lib/seo/robots";

const realFetch = globalThis.fetch;
afterEach(() => void (globalThis.fetch = realFetch));

type Page = string | { body?: string; status?: number; headers?: Record<string, string> };

/** Audits `url` on a pretend site. Addresses that aren't listed answer 404. */
async function audit(url: string, pages: Record<string, Page>) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const page = pages[String(input)] ?? { status: 404 };
    const { body = "", status = 200, headers = {} } = typeof page === "string" ? { body: page } : page;
    return new Response(status === 301 ? null : body, { status, headers: { "content-type": "text/html", ...headers } });
  }) as typeof fetch;
  const report = await runAudit(url, "user-1");
  return { report, check: (key: string) => report.checks.find((check) => check.key === key)! };
}
const html = (body = "", head = "") => `<!doctype html><html lang="en"><head>${head}</head><body>${body}</body></html>`;
const URL_ = "https://1.1.1.1/";

describe("audit accuracy", () => {
  it("reports a page hidden from search, by tag or header", async () => {
    const byTag = await audit(URL_, { [URL_]: html("", '<meta name="ROBOTS" content="NOINDEX, nofollow">') });
    expect(byTag.check("indexable")).toMatchObject({ severity: "CRITICAL", scoreImpact: 20 });
    const byHeader = await audit(URL_, { [URL_]: { body: html(), headers: { "x-robots-tag": "noindex" } } });
    expect(byHeader.check("indexable").severity).toBe("CRITICAL");
    const visible = await audit(URL_, { [URL_]: html("", '<meta name="robots" content="index, max-image-preview:none">') });
    expect(visible.check("indexable").scoreImpact).toBe(0);
  });

  it("reports robots.txt blocking Google and AI search", async () => {
    const robots = "User-agent: *\nDisallow: /\n\nUser-agent: PerplexityBot\nAllow: /";
    const { check } = await audit(URL_, { [URL_]: html(), [`${URL_}robots.txt`]: robots });
    expect(check("crawlable").severity).toBe("CRITICAL");
    expect(check("ai_crawlers").evidence).toEqual(["OAI-SearchBot", "Claude-SearchBot"]);
  });

  it("checks where the canonical points", async () => {
    const at = async (href: string) => (await audit(`${URL_}a`, { [`${URL_}a`]: html("", `<link rel="canonical" href="${href}">`) })).check("canonical_target").scoreImpact;
    expect(await at("https://other.example/a")).toBe(8);
    expect(await at("https://1.1.1.1/b")).toBe(3);
    expect(await at("https://1.1.1.1/a/")).toBe(0);
    expect(await at("/a")).toBe(0);
  });

  it("counts words in any language, and skips scripts", async () => {
    expect(countWords("नमस्ते दुनिया")).toBe(2);
    expect(countWords("我喜欢喝咖啡")).toBeGreaterThan(2);
    const { check } = await audit(URL_, { [URL_]: html("<p>two words</p><script>var a = 'not these';</script>") });
    expect(check("word_count").evidence).toEqual(["2"]);
  });

  it("judges the address that answered, not the one typed", async () => {
    const { report, check } = await audit("http://1.1.1.1/", { "http://1.1.1.1/": { status: 301, headers: { location: URL_ } }, [URL_]: html() });
    expect(report.normalizedUrl).toBe(URL_);
    expect(check("https").scoreImpact).toBe(0);
  });

  it("counts full, relative and rooted links to the same site", async () => {
    const page = `${URL_}blog/post`;
    const { check } = await audit(page, { [page]: html('<a href="https://1.1.1.1/a">a</a><a href="b">b</a><a href="/c">c</a><a href="#top">d</a><a href="https://other.example">e</a><a href="mailto:a@b.c">f</a>') });
    expect(check("internal_links").description).toBe("Detected 3 internal links.");
    expect(check("external_links").description).toBe("Detected 1 external links.");
  });

  it("names the pictures at fault, and leaves decoration and the first screen alone", async () => {
    const { check } = await audit(URL_, { [URL_]: html('<img src="a.png"><img src="b.png" alt=""><img src="c.png" alt="c"><img src="d.png" alt="d">') });
    expect(check("images_alt").evidence).toEqual(["a.png"]);
    expect(check("images_lazy").evidence).toEqual(["d.png"]);
  });

  it("doesn't score error pages, blocked visits or files", async () => {
    for (const page of [{ status: 403, body: html("", "<title>Just a moment...</title>") }, { status: 500 }, { headers: { "content-type": "application/pdf" } }]) {
      expect((await audit(URL_, { [URL_]: page })).report.status).toBe("FAILED");
    }
  });

  it("reads Google's speed numbers in the right units, and leaves out what is missing", () => {
    expect(readPsi({ loadingExperience: { metrics: { CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 30 }, INTERACTION_TO_NEXT_PAINT: { percentile: 180 } } } }))
      .toEqual({ cls: 0.3, inp: 0.18, lcp: undefined, fcp: undefined, ttfb: undefined });
    expect(readPsi({ lighthouseResult: { audits: { "cumulative-layout-shift": { numericValue: 0.12 }, "largest-contentful-paint": { numericValue: 2400 } } } }))
      .toMatchObject({ cls: 0.12, lcp: 2.4 });
  });
});

describe("robots.txt rules", () => {
  it("follows Google's matching", () => {
    const may = robotsRules("User-agent: a\nUser-agent: b\nDisallow: /private\nAllow: /private/ok\nDisallow: /*.pdf$\n\nUser-agent: *\nDisallow:");
    expect(may("A", "/private/x")).toBe(false);
    expect(may("b", "/private/ok")).toBe(true);
    expect(may("a", "/file.pdf")).toBe(false);
    expect(may("a", "/file.pdf?x")).toBe(true);
    expect(may("c", "/private")).toBe(true);
    expect(robotsRules("")("a", "/")).toBe(true);
    expect(robotsRules("User-agent: *\nDisallow: /$")("a", "/")).toBe(false);
    expect(robotsRules("User-agent: *\nDisallow: /$")("a", "/x")).toBe(true);
  });
});
