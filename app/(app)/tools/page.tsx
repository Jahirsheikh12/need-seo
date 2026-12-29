import type { Metadata } from "next";
import Link from "next/link";
import { ToolArt } from "@/components/seo/art";
import { TOOL_GROUPS } from "@/components/seo/tool-nav";

export const metadata: Metadata = {
  title: "SEO tools",
  description: "Seventeen SEO tools: audits, meta tags, schema, sitemaps, redirects, word counts and more.",
  alternates: { canonical: "/tools" },
};

export default function ToolsPage() {
  return (
    <div className="space-y-12">
      <header>
        <h1 className="text-4xl sm:text-5xl">SEO tools</h1>
        <p className="mt-4 max-w-2xl text-lg">Seventeen tools, grouped by the job. Most need no account.</p>
      </header>
      {TOOL_GROUPS.map(({ title, tools }) => (
        <section key={title}>
          <h2 className="text-2xl">{title}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {tools.map(({ slug, label, note }) => (
              <li key={slug}>
                <Link href={`/${slug}`} className="flex h-full items-center gap-4 rounded-2xl border bg-card p-3 pr-5 transition-[translate,border-color] duration-200 ease-settle hover:-translate-y-0.5 hover:border-foreground/35">
                  <span className="grid h-20 w-28 shrink-0 place-items-center rounded-lg bg-muted"><ToolArt slug={slug} className="w-24" /></span>
                  <span><span className="block font-medium">{label}</span><span className="mt-0.5 block text-[15px] leading-snug text-muted-foreground">{note}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
