import { describe, expect, it } from "bun:test";
import { runUtilityTool } from "../../lib/tool-engine";

describe("tool engine contract", () => {
  it("generates schema JSON-LD payload", () => {
    const result = runUtilityTool("schema", {
      primary: "My Product",
      secondary: "https://example.com",
    });

    const parsed = JSON.parse(result.output) as {
      "@context"?: string;
      "@type"?: string;
      name?: string;
    };

    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@type"]).toBe("WebSite");
    expect(parsed.name).toBe("My Product");
  });

  it("supports schema faq format from question-answer lines", () => {
    const result = runUtilityTool("schema", {
      primary: "What is SEO?|Search engine optimization.\nWhy audit?|To improve rankings.",
      secondary: "type=faq",
    });
    const parsed = JSON.parse(result.output) as {
      "@type"?: string;
      mainEntity?: Array<{ name?: string }>;
    };

    expect(parsed["@type"]).toBe("FAQPage");
    expect(parsed.mainEntity?.length).toBe(2);
    expect(parsed.mainEntity?.[0]?.name).toBe("What is SEO?");
  });

  it("supports schema product format with JSON secondary options", () => {
    const result = runUtilityTool("schema", {
      primary: "Starter Plan",
      secondary: JSON.stringify({
        type: "product",
        url: "https://example.com/pricing/starter",
        price: "19.99",
        currency: "USD",
        brand: "My SEO Platform",
      }),
    });
    const parsed = JSON.parse(result.output) as {
      "@type"?: string;
      offers?: { price?: string; priceCurrency?: string };
      brand?: { name?: string };
    };

    expect(parsed["@type"]).toBe("Product");
    expect(parsed.offers?.price).toBe("19.99");
    expect(parsed.offers?.priceCurrency).toBe("USD");
    expect(parsed.brand?.name).toBe("My SEO Platform");
  });

  it("returns word counter summary JSON", () => {
    const result = runUtilityTool("word-counter", {
      primary: "SEO writing helps ranking.",
    });
    const parsed = JSON.parse(result.output) as {
      words?: number;
      characters?: number;
      sentences?: number;
    };

    expect(parsed.words).toBe(4);
    expect(parsed.characters).toBeGreaterThan(0);
    expect(parsed.sentences).toBe(1);
  });

  it("rejects redirects with empty input", () => {
    expect(() =>
      runUtilityTool("redirects", {
        primary: "",
      }),
    ).toThrow("Provide at least one redirect line in the format /from,/to.");
  });

  it("rejects oversized inputs", () => {
    expect(() =>
      runUtilityTool("meta-tags", {
        primary: "a".repeat(40_001),
        secondary: "",
      }),
    ).toThrow("Input is too large.");
  });

  it("supports sitemap metadata syntax per URL line", () => {
    const result = runUtilityTool("sitemap-generator", {
      primary: "https://example.com/|2026-03-05|daily|0.9",
    });

    expect(result.output).toContain("<lastmod>2026-03-05</lastmod>");
    expect(result.output).toContain("<changefreq>daily</changefreq>");
    expect(result.output).toContain("<priority>0.9</priority>");
  });

  it("supports redirect output formats", () => {
    const result = runUtilityTool("redirects", {
      primary: "/old,/new,302",
      secondary: "format=netlify",
    });
    expect(result.output).toBe("/old /new 302!");
  });

  it("supports robots options and emits crawl-delay + sitemap", () => {
    const result = runUtilityTool("robots-txt", {
      primary: "https://example.com/products",
      secondary: "bot=Googlebot,allow=/,disallow=/admin|/internal,crawl-delay=5",
    });

    expect(result.output).toContain("User-agent: Googlebot");
    expect(result.output).toContain("Allow: /");
    expect(result.output).toContain("Disallow: /admin");
    expect(result.output).toContain("Disallow: /internal");
    expect(result.output).toContain("Crawl-delay: 5");
    expect(result.output).toContain("Sitemap: https://example.com/sitemap.xml");
  });

  it("adds x-default fallback when hreflang mappings are provided", () => {
    const result = runUtilityTool("hreflang", {
      primary: "en-us,/us\nfr-fr,/fr",
      secondary: "url=https://example.com",
    });

    expect(result.output).toContain('hreflang="en-us" href="https://example.com/us"');
    expect(result.output).toContain('hreflang="fr-fr" href="https://example.com/fr"');
    expect(result.output).toContain('hreflang="x-default" href="https://example.com/"');
  });

  it("normalizes disavow entries from domains, urls, and comments", () => {
    const result = runUtilityTool("disavow-generator", {
      primary: "# keep this\nspam.example\nhttps://bad.example/path?q=1",
    });

    expect(result.output).toContain("# keep this");
    expect(result.output).toContain("domain:spam.example");
    expect(result.output).toContain("domain:bad.example");
  });

  it("builds UTM URLs and preserves existing query params", () => {
    const result = runUtilityTool("utm-builder", {
      primary: "https://example.com/landing?ref=abc",
      secondary: "source=google,medium=cpc,campaign=spring,term=seo,content=ad1",
    });

    const [urlLine] = result.output.split("\n");
    expect(urlLine).toContain("https://example.com/landing?ref=abc&");
    expect(urlLine).toContain("utm_source=google");
    expect(urlLine).toContain("utm_medium=cpc");
    expect(urlLine).toContain("utm_campaign=spring");
    expect(urlLine).toContain("utm_term=seo");
    expect(urlLine).toContain("utm_content=ad1");
  });

  it("adds top keyword analytics", () => {
    const result = runUtilityTool("keyword-density", {
      primary: "SEO strategy helps SEO content grow rankings and strategy clarity.",
      secondary: "keyword=seo",
    });
    const parsed = JSON.parse(result.output) as {
      keyword?: string;
      topKeywords?: Array<{ keyword?: string }>;
    };

    expect(parsed.keyword).toBe("seo");
    expect(Array.isArray(parsed.topKeywords)).toBe(true);
    expect(parsed.topKeywords?.length).toBeGreaterThan(0);
  });

  it("supports phrase-level keyword density statistics", () => {
    const result = runUtilityTool("keyword-density", {
      primary: "AI visibility improves SEO visibility and AI citations.",
      secondary: "keyword=visibility,phrases=ai visibility|seo visibility",
    });
    const parsed = JSON.parse(result.output) as {
      phraseStats?: Array<{ phrase?: string; count?: number }>;
    };

    expect(parsed.phraseStats?.length).toBe(2);
    expect(parsed.phraseStats?.find((entry) => entry.phrase === "ai visibility")?.count).toBe(1);
    expect(parsed.phraseStats?.find((entry) => entry.phrase === "seo visibility")?.count).toBe(1);
  });
});
