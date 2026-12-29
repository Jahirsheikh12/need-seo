import {
  ArrowLeftRight, Braces, CodeXml, FileSearch, Gauge, Globe, Layers, ListChecks, type LucideIcon,
  Map as MapIcon, Percent, Scale, Share2, Bot, Sparkles, Tags, Unlink, WholeWord,
} from "lucide-react";
import type { ToolSlug } from "@/lib/tools";

export type ToolLink = { slug: ToolSlug; label: string; note: string; icon: LucideIcon };

/** Every tool once, grouped by the job it does. Drives the menus, the sidebar and the tools page. */
export const TOOL_GROUPS: { title: string; tools: ToolLink[] }[] = [
  {
    title: "Audit pages",
    tools: [
      { slug: "bulk", label: "Bulk audit", note: "Several pages in one run", icon: Layers },
      { slug: "compare", label: "Compare pages", note: "Up to five, side by side", icon: Scale },
      { slug: "vitals", label: "Core Web Vitals", note: "Loading and layout speed", icon: Gauge },
      { slug: "ai-suite", label: "AI search", note: "Readiness for AI answers", icon: Sparkles },
    ],
  },
  {
    title: "Write tags",
    tools: [
      { slug: "meta-tags", label: "Meta tags", note: "Title, description, canonical", icon: CodeXml },
      { slug: "open-graph", label: "Open Graph", note: "Previews on social sites", icon: Share2 },
      { slug: "schema", label: "Schema markup", note: "JSON-LD for four page types", icon: Braces },
      { slug: "hreflang", label: "Hreflang", note: "Languages and regions", icon: Globe },
      { slug: "serp", label: "Search preview", note: "Your listing on Google", icon: FileSearch },
    ],
  },
  {
    title: "Create site files",
    tools: [
      { slug: "robots-txt", label: "Robots.txt", note: "What crawlers may read", icon: Bot },
      { slug: "sitemap-generator", label: "XML sitemap", note: "Every page you want found", icon: MapIcon },
      { slug: "redirects", label: "Redirects", note: "Rules for five platforms", icon: ArrowLeftRight },
      { slug: "disavow-generator", label: "Disavow file", note: "Links to ignore", icon: Unlink },
    ],
  },
  {
    title: "Check content",
    tools: [
      { slug: "keyword-density", label: "Keyword density", note: "How often words appear", icon: Percent },
      { slug: "word-counter", label: "Word counter", note: "Length and reading time", icon: WholeWord },
      { slug: "utm-builder", label: "UTM links", note: "Campaign tracking", icon: Tags },
      { slug: "seo-checklist", label: "SEO checklist", note: "Twelve launch tasks", icon: ListChecks },
    ],
  },
];
