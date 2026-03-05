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
});
