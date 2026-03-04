import { env } from "@/lib/env";

export interface PsiSnapshot {
  lcp?: number;
  cls?: number;
  inp?: number;
  fcp?: number;
  ttfb?: number;
}

function extractNumericValue(data: unknown): number | undefined {
  if (!data || typeof data !== "object") return undefined;
  const maybe = data as { percentile?: number; numericValue?: number };
  if (typeof maybe.percentile === "number") return maybe.percentile / 1000;
  if (typeof maybe.numericValue === "number") return maybe.numericValue / 1000;
  return undefined;
}

export async function fetchPsiMetrics(url: string): Promise<PsiSnapshot | undefined> {
  if (!env.pagespeedApiKey) return undefined;

  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("key", env.pagespeedApiKey);
  endpoint.searchParams.set("category", "performance");

  const response = await fetch(endpoint.toString(), {
    method: "GET",
    cache: "no-store",
    headers: {
      "User-Agent": "my-seo-platform/1.0",
    },
  });

  if (!response.ok) {
    return undefined;
  }

  const json = (await response.json()) as {
    loadingExperience?: { metrics?: Record<string, unknown> };
    lighthouseResult?: { audits?: Record<string, { numericValue?: number }> };
  };

  const metrics = json.loadingExperience?.metrics ?? {};
  const audits = json.lighthouseResult?.audits ?? {};

  return {
    lcp: extractNumericValue(metrics.LARGEST_CONTENTFUL_PAINT_MS) ?? (audits["largest-contentful-paint"]?.numericValue ?? 0) / 1000,
    cls: extractNumericValue(metrics.CUMULATIVE_LAYOUT_SHIFT_SCORE) ?? audits["cumulative-layout-shift"]?.numericValue,
    inp: extractNumericValue(metrics.INTERACTION_TO_NEXT_PAINT),
    fcp: (audits["first-contentful-paint"]?.numericValue ?? 0) / 1000,
    ttfb: (audits["server-response-time"]?.numericValue ?? 0) / 1000,
  };
}
