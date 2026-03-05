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
});
