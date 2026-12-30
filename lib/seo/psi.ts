import { env } from "@/lib/env";

export interface PsiSnapshot {
  lcp?: number;
  cls?: number;
  inp?: number;
  fcp?: number;
  ttfb?: number;
}

type PsiResponse = {
  loadingExperience?: { metrics?: Record<string, { percentile?: number }> };
  lighthouseResult?: { audits?: Record<string, { numericValue?: number }> };
};

/** Real visitors' numbers where Google has them, otherwise its lab test. Metrics without data stay undefined. */
export function readPsi({ loadingExperience, lighthouseResult }: PsiResponse): PsiSnapshot {
  const pick = (metric: string, metricUnit: number, audit?: string, auditUnit = 1000) => {
    const real = loadingExperience?.metrics?.[metric]?.percentile;
    if (typeof real === "number") return real / metricUnit;
    const lab = audit ? lighthouseResult?.audits?.[audit]?.numericValue : undefined;
    return typeof lab === "number" ? lab / auditUnit : undefined;
  };
  return {
    lcp: pick("LARGEST_CONTENTFUL_PAINT_MS", 1000, "largest-contentful-paint"),
    // Google sends real layout shift as a whole number: 10 means 0.10
    cls: pick("CUMULATIVE_LAYOUT_SHIFT_SCORE", 100, "cumulative-layout-shift", 1),
    inp: pick("INTERACTION_TO_NEXT_PAINT", 1000),
    fcp: pick("FIRST_CONTENTFUL_PAINT_MS", 1000, "first-contentful-paint"),
    ttfb: pick("EXPERIENCE_TIME_TO_FIRST_BYTE", 1000, "server-response-time"),
  };
}

/** Undefined when Google can't say. An audit never fails because of it. */
export async function fetchPsiMetrics(url: string): Promise<PsiSnapshot | undefined> {
  if (!env.pagespeedApiKey) return undefined;

  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url);
  endpoint.searchParams.set("key", env.pagespeedApiKey);
  endpoint.searchParams.set("category", "performance");
  endpoint.searchParams.set("strategy", "mobile");

  try {
    const response = await fetch(endpoint, { cache: "no-store", signal: AbortSignal.timeout(45_000) });
    return response.ok ? readPsi((await response.json()) as PsiResponse) : undefined;
  } catch {
    return undefined;
  }
}
