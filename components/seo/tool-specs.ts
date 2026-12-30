import type { ToolSlug } from "@/lib/tools";

export type Values = Record<string, string>;

export type Field = {
  name: string;
  label: string;
  /** `url` and `urls` are checked before anything is sent. */
  kind?: "text" | "url" | "urls" | "lines" | "prose" | "select" | "date" | "scan";
  hint?: string;
  placeholder?: string;
  options?: [value: string, label: string][];
  initial?: string;
  optional?: boolean;
  /** Half width beside its neighbour from the small breakpoint up. */
  half?: boolean;
  /** Ideal length in characters, shown as a live count. */
  ideal?: [min: number, max: number];
  when?: (values: Values) => boolean;
};

export type ToolSpec = {
  lead: string;
  fields: Field[];
  action: string;
  tip: string;
  example?: Values;
  /** What the API expects; the API itself is unchanged. */
  request: (values: Values) => { primary: string; secondary?: string };
  file?: { ext: "txt" | "json" | "xml" | "md" | "html"; mime: string };
};

/** Accepts what the audit engine accepts: an address with or without https://. */
export function isWebAddress(input: string): boolean {
  const value = input.trim();
  if (!value || /\s/.test(value)) return false;
  try {
    const { protocol, hostname } = new URL(/^[a-z][a-z0-9+\-.]*:\/\//i.test(value) ? value : `https://${value}`);
    return /^https?:$/.test(protocol) && /[^.]\.[^.]/.test(hostname);
  } catch {
    return false;
  }
}

export const lines = (text = "") => text.split(/\n+/).map((line) => line.trim()).filter(Boolean);

/** Options travel as JSON, so a comma inside a description stays inside it. */
function options(values: Values): string {
  const filled = Object.entries(values).filter(([, value]) => value?.trim());
  return filled.length ? JSON.stringify(Object.fromEntries(filled)) : "";
}

const HTML = { ext: "html", mime: "text/html;charset=utf-8" } as const;
const TEXT = { ext: "txt", mime: "text/plain;charset=utf-8" } as const;
const XML = { ext: "xml", mime: "application/xml;charset=utf-8" } as const;
const JSON_FILE = { ext: "json", mime: "application/json;charset=utf-8" } as const;

const isType = (...types: string[]) => (values: Values) => types.includes(values.type);

export const TOOL_SPECS: Record<ToolSlug, ToolSpec> = {
  bulk: {
    lead: "Audit several pages in one run and see which needs work first.",
    fields: [{ name: "urls", label: "Page addresses", kind: "urls", placeholder: "yoursite.com\nyoursite.com/pricing\nyoursite.com/blog", hint: "One per line. Free covers 3 pages a run, paid plans 10." }],
    action: "Audit these pages",
    tip: "Start with the pages that bring in the most visitors.",
    example: { urls: "example.com\nexample.org\nexample.net" },
    request: ({ urls }) => ({ primary: urls }),
  },
  compare: {
    lead: "Score pages against each other and see which comes out ahead.",
    fields: [{ name: "urls", label: "Page addresses", kind: "urls", placeholder: "yoursite.com\ncompetitor.com", hint: "One per line, at least two. Free compares 2 pages, paid plans 5." }],
    action: "Compare pages",
    tip: "Compare pages that answer the same search, such as two pricing pages.",
    example: { urls: "example.com\nwikipedia.org" },
    request: ({ urls }) => ({ primary: urls }),
  },
  vitals: {
    lead: "Look up how fast a page loads, responds and settles.",
    fields: [{ name: "url", label: "Page address", kind: "url", placeholder: "yoursite.com" }],
    action: "Check speed",
    tip: "Check again after each fix. Real visitor data takes about 28 days to catch up.",
    example: { url: "example.com" },
    request: ({ url }) => ({ primary: url }),
  },
  "ai-suite": {
    lead: "Get a new title, description, answers and schema for a page, written from what is on it.",
    fields: [{ name: "scan", label: "Audited page", kind: "scan" }],
    action: "Write the fixes",
    tip: "The AI reads the page as it is now. Check its facts before you publish.",
    request: ({ scan }) => ({ primary: scan }),
  },
  schema: {
    lead: "Fill in the details and copy the JSON-LD into your page.",
    fields: [
      { name: "type", label: "Page type", kind: "select", initial: "website", options: [["website", "Website"], ["article", "Article"], ["product", "Product"], ["faq", "Questions and answers"]] },
      { name: "name", label: "Name or headline", when: isType("website", "article", "product") },
      { name: "faq", label: "Questions and answers", kind: "lines", placeholder: "Do you ship abroad?|Yes, to 30 countries.", hint: "One pair per line, with a | between question and answer.", when: isType("faq") },
      { name: "url", label: "Page address", kind: "url", placeholder: "yoursite.com/page", when: isType("website", "article", "product") },
      { name: "description", label: "Description", kind: "prose", when: isType("website", "article", "product") },
      { name: "image", label: "Image address", kind: "url", placeholder: "yoursite.com/image.jpg", when: isType("article", "product") },
      { name: "author", label: "Author", half: true, when: isType("article") },
      { name: "publisher", label: "Publisher", half: true, when: isType("article") },
      { name: "published", label: "Published on", kind: "date", optional: true, hint: "Leave empty to use today.", when: isType("article") },
      { name: "brand", label: "Brand", when: isType("product") },
      { name: "price", label: "Price", placeholder: "29.00", half: true, when: isType("product") },
      { name: "currency", label: "Currency", placeholder: "USD", initial: "USD", half: true, when: isType("product") },
    ],
    action: "Create markup",
    tip: "Only mark up what visitors can see on the page.",
    example: { type: "product", name: "Trail running shoe", url: "example.com/shoes/trail", description: "Lightweight shoe with a 6 mm drop.", image: "example.com/shoes/trail.jpg", brand: "Example Sports", price: "119.00", currency: "USD" },
    request: ({ name, faq, ...rest }) => ({ primary: rest.type === "faq" ? faq : name, secondary: options(rest) }),
    file: { ext: "json", mime: "application/ld+json;charset=utf-8" },
  },
  serp: {
    lead: "See your title and description as a search result before you publish.",
    fields: [
      { name: "title", label: "Page title", ideal: [35, 60] },
      { name: "url", label: "Page address", kind: "url", placeholder: "yoursite.com/page" },
      { name: "description", label: "Description", kind: "prose", ideal: [70, 155] },
    ],
    action: "Preview listing",
    tip: "Put the words people search for near the start of the title.",
    example: { title: "Technical SEO checklist for small sites", url: "example.com/seo-checklist", description: "Work through canonical tags, structured data, redirects and page speed in the order that matters, with an example for each step." },
    request: ({ title, ...rest }) => ({ primary: title, secondary: options(rest) }),
    file: TEXT,
  },
  "robots-txt": {
    lead: "Tell crawlers which parts of your site to read and which to skip.",
    fields: [
      { name: "url", label: "Site address", kind: "url", placeholder: "yoursite.com", hint: "Used for the link to your sitemap." },
      { name: "disallow", label: "Folders to block", kind: "lines", initial: "/admin/\n/internal/", hint: "One per line. Leave empty to block nothing.", optional: true },
      { name: "allow", label: "Folders to allow", kind: "lines", initial: "/", hint: "One per line.", optional: true },
      { name: "bot", label: "Crawler", initial: "*", hint: "* means every crawler.", half: true },
      { name: "delay", label: "Seconds between requests", placeholder: "2", optional: true, half: true },
    ],
    action: "Create robots.txt",
    tip: "Blocking a folder hides it from crawlers, not from people with the link.",
    example: { url: "example.com", disallow: "/staging/\n/private/", allow: "/", bot: "Googlebot", delay: "" },
    // "|" reads as an empty list; leaving the key out would bring back the server's defaults.
    request: ({ url, disallow, allow, bot, delay }) => ({
      primary: url,
      secondary: options({ disallow: lines(disallow).join("|") || "|", allow: lines(allow).join("|") || "|", bot, delay }),
    }),
    file: TEXT,
  },
  "open-graph": {
    lead: "Choose the title, text and picture people see when your page is shared.",
    fields: [
      { name: "title", label: "Title" },
      { name: "description", label: "Description", kind: "prose" },
      { name: "url", label: "Page address", kind: "url", placeholder: "yoursite.com/page" },
      { name: "image", label: "Image address", kind: "url", placeholder: "yoursite.com/share.png", hint: "1200 by 630 pixels suits most sites." },
      { name: "type", label: "Content type", kind: "select", initial: "website", options: [["website", "Website"], ["article", "Article"], ["product", "Product"], ["profile", "Profile"]] },
    ],
    action: "Create tags",
    tip: "Paste the tags inside <head>, then share the page once to check them.",
    example: { title: "Trail running shoes", description: "Six pairs tested on wet rock, mud and gravel.", url: "example.com/shoes", image: "example.com/shoes/share.png", type: "article" },
    request: ({ title, ...rest }) => ({ primary: title, secondary: options(rest) }),
    file: HTML,
  },
  "meta-tags": {
    lead: "Write the title, description, canonical and robots tags in one go.",
    fields: [
      { name: "title", label: "Page title", ideal: [35, 60] },
      { name: "description", label: "Description", kind: "prose", ideal: [70, 160] },
      { name: "canonical", label: "Canonical address", kind: "url", placeholder: "yoursite.com/page", hint: "The one address you want search engines to list." },
      { name: "robots", label: "Show in search", kind: "select", initial: "index,follow", options: [["index,follow", "Yes, and follow links"], ["index,nofollow", "Yes, but don't follow links"], ["noindex,follow", "No, but follow links"], ["noindex,nofollow", "No"]] },
    ],
    action: "Create tags",
    tip: "Give every page its own title and description.",
    example: { title: "Trail running shoes tested on rock, mud and gravel", description: "We ran 40 miles in each of six trail shoes on wet rock, deep mud and loose gravel. See which one gripped best, and which to leave on the shelf.", canonical: "example.com/shoes", robots: "index,follow" },
    request: ({ title, ...rest }) => ({ primary: title, secondary: options(rest) }),
    file: HTML,
  },
  hreflang: {
    lead: "Point search engines to the right language version of each page.",
    fields: [
      { name: "url", label: "Site address", kind: "url", placeholder: "yoursite.com" },
      { name: "pages", label: "Language versions", kind: "lines", placeholder: "en, /en\nfr, /fr\nx-default, /", hint: "One per line: language code, comma, path. A default is added if you leave it out." },
    ],
    action: "Create tags",
    tip: "Put the full set on every version, including a link to itself.",
    example: { url: "example.com", pages: "en, /en\nen-us, /us\nfr, /fr\nx-default, /" },
    request: ({ url, pages }) => ({ primary: pages, secondary: options({ url }) }),
    file: HTML,
  },
  "keyword-density": {
    lead: "Count how often a word appears, and which words your text leans on.",
    fields: [
      { name: "text", label: "Your text", kind: "prose", placeholder: "Paste the page text here" },
      { name: "keyword", label: "Word to count", placeholder: "coffee", half: true },
      { name: "phrases", label: "Phrases to count", placeholder: "coffee beans, light roast", hint: "Separate with commas.", optional: true, half: true },
    ],
    action: "Count keywords",
    tip: "There is no ideal percentage. If it reads oddly aloud, use the word less.",
    example: { text: "Our coffee beans are roasted on Mondays. Light roast coffee tastes brighter, and dark roast coffee tastes fuller. Buy coffee beans by the bag or subscribe.", keyword: "coffee", phrases: "coffee beans, light roast" },
    request: ({ text, keyword, phrases = "" }) => ({ primary: text, secondary: options({ keyword, phrases: phrases.split(",").map((p) => p.trim()).filter(Boolean).join("|") }) }),
    file: JSON_FILE,
  },
  redirects: {
    lead: "Turn a list of old and new addresses into rules for your server.",
    fields: [
      { name: "format", label: "Platform", kind: "select", initial: "nginx", options: [["nginx", "Nginx"], ["apache", "Apache"], ["netlify", "Netlify"], ["vercel", "Vercel"], ["csv", "CSV file"]] },
      { name: "rules", label: "Redirects", kind: "lines", placeholder: "/old-page, /new-page\n/sale, /offers, 302", hint: "One per line: old path, new path. Add 302 for a temporary move; 301 is the default." },
    ],
    action: "Create rules",
    tip: "Send each old page to its closest match, not to the home page.",
    example: { format: "netlify", rules: "/old-page, /new-page\n/docs-v1, /docs, 302" },
    request: ({ rules, format }) => ({ primary: rules, secondary: options({ format }) }),
    file: TEXT,
  },
  "sitemap-generator": {
    lead: "List your pages and get a sitemap that search engines can read.",
    fields: [
      { name: "urls", label: "Page addresses", kind: "urls", placeholder: "yoursite.com\nyoursite.com/blog", hint: "One per line. Duplicates are removed." },
      { name: "lastmod", label: "Last changed", kind: "date", optional: true, half: true },
      { name: "changefreq", label: "How often it changes", kind: "select", initial: "weekly", options: [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"], ["yearly", "Yearly"]], half: true },
    ],
    action: "Create sitemap",
    tip: "Save it as sitemap.xml in the top folder of your site, then link to it from robots.txt.",
    example: { urls: "example.com\nexample.com/blog\nexample.com/pricing", lastmod: "", changefreq: "weekly" },
    request: ({ urls, lastmod, changefreq }) => ({ primary: lines(urls).map((url) => `${url}|${lastmod}|${changefreq}`).join("\n") }),
    file: XML,
  },
  "disavow-generator": {
    lead: "Make the file that asks Google to ignore links from bad sites.",
    fields: [{ name: "domains", label: "Sites to ignore", kind: "lines", placeholder: "spam-site.com\nhttps://bad-links.com/page", hint: "One per line. Page addresses become whole sites." }],
    action: "Create file",
    tip: "Most sites never need this. Use it for a manual penalty or links you paid for.",
    example: { domains: "spam.example\nhttps://links.example/bad-page" },
    request: ({ domains }) => ({ primary: domains }),
    file: TEXT,
  },
  "word-counter": {
    lead: "Count words and sentences, and estimate how long a text takes to read.",
    fields: [{ name: "text", label: "Your text", kind: "prose", placeholder: "Paste or type your text" }],
    action: "Count words",
    tip: "A reading ease of 60 to 70 suits most web pages. Higher is easier.",
    example: { text: "Clear pages are easier to find. Write one idea per paragraph, put the answer first, and cut what the reader already knows." },
    request: ({ text }) => ({ primary: text }),
    file: JSON_FILE,
  },
  "utm-builder": {
    lead: "Tag a link so your analytics can tell which campaign it came from.",
    fields: [
      { name: "url", label: "Page address", kind: "url", placeholder: "yoursite.com/offer" },
      { name: "source", label: "Source", placeholder: "newsletter", hint: "Where the link appears.", half: true },
      { name: "medium", label: "Medium", placeholder: "email", hint: "The type of channel.", half: true },
      { name: "campaign", label: "Campaign", placeholder: "spring-sale" },
      { name: "term", label: "Search term", optional: true, half: true },
      { name: "content", label: "Version", placeholder: "blue-button", optional: true, half: true },
    ],
    action: "Create link",
    tip: "Use lowercase everywhere. Email and email count as two sources.",
    example: { url: "example.com/pricing", source: "linkedin", medium: "social", campaign: "spring-sale", term: "", content: "video-a" },
    request: ({ url, ...rest }) => ({ primary: url, secondary: options(rest) }),
    file: TEXT,
  },
  "seo-checklist": {
    lead: "Twelve tasks to finish before you launch, grouped by type.",
    fields: [],
    action: "Create checklist",
    tip: "Paste it into your issue tracker. The boxes are Markdown.",
    request: () => ({ primary: "" }),
    file: { ext: "md", mime: "text/markdown;charset=utf-8" },
  },
};

/** First problem per field, or an empty object when the form can be sent. */
export function validate(spec: ToolSpec, values: Values): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const { name, label, kind, optional, when } of spec.fields) {
    if (when && !when(values)) continue;
    const value = values[name]?.trim() ?? "";
    if (!value) {
      if (!optional) errors[name] = kind === "scan" ? "Choose an audited page." : `${label} is empty.`;
    } else if (kind === "url" && !isWebAddress(value)) {
      errors[name] = "Enter a full address, such as yoursite.com/page.";
    } else if (kind === "urls") {
      const bad = lines(value).find((line) => !isWebAddress(line));
      if (bad) errors[name] = `"${bad}" isn't a page address.`;
    }
  }
  return errors;
}
