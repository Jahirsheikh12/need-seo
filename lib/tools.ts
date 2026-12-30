export const TOOL_CONFIG = {
  bulk: {
    title: "Bulk SEO Scanner",
    description: "Scan multiple URLs in one run and get score distribution.",
  },
  compare: {
    title: "SEO Comparison Tool",
    description: "Compare SEO scores side-by-side for up to 5 pages.",
  },
  schema: {
    title: "Schema Markup Generator",
    description: "Generate JSON-LD for your pages.",
  },
  serp: {
    title: "SERP Preview",
    description: "Preview how your listing appears in search results.",
  },
  vitals: {
    title: "Core Web Vitals Checker",
    description: "Fetch LCP, CLS, INP, FCP and TTFB snapshot.",
  },
  "robots-txt": {
    title: "Robots.txt Generator",
    description: "Generate crawler directives for search bots.",
  },
  "open-graph": {
    title: "Open Graph Generator",
    description: "Create Open Graph + Twitter Card tags quickly.",
  },
  "meta-tags": {
    title: "Meta Tag Generator",
    description: "Generate complete head tags for SEO basics.",
  },
  hreflang: {
    title: "Hreflang Generator",
    description: "Build hreflang tags for international targeting.",
  },
  "keyword-density": {
    title: "Keyword Density Checker",
    description: "Analyze keyword frequency and density in your content.",
  },
  redirects: {
    title: "Redirect Generator",
    description: "Create 301/302 rules for multiple server types.",
  },
  "sitemap-generator": {
    title: "XML Sitemap Generator",
    description: "Generate a valid XML sitemap from URLs.",
  },
  "disavow-generator": {
    title: "Disavow File Generator",
    description: "Prepare Google disavow files for toxic domains.",
  },
  "word-counter": {
    title: "Word Counter",
    description: "Count words, characters, and estimate reading time.",
  },
  "utm-builder": {
    title: "UTM Builder",
    description: "Create campaign-tracked URLs for analytics.",
  },
  "seo-checklist": {
    title: "SEO Checklist",
    description: "Track implementation of technical/content SEO tasks.",
  },
  "ai-suite": {
    title: "AI SEO Suite",
    description: "Fixes written from your page, with scores for AI search.",
  },
} as const;

export type ToolSlug = keyof typeof TOOL_CONFIG;

export const TOOL_SLUGS = Object.keys(TOOL_CONFIG) as ToolSlug[];
