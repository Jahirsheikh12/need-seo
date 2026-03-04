import Link from "next/link";
import { Sparkles, Gauge, BrainCircuit, ArrowRight } from "lucide-react";
import { ScanForm } from "@/components/seo/scan-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TOOL_CONFIG, TOOL_SLUGS } from "@/lib/tools";

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl border border-white/50 bg-gradient-to-br from-cyan-50 via-white to-sky-100 p-8 shadow-xl shadow-cyan-200/30 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr]">
          <div className="space-y-5">
            <p className="inline-flex items-center gap-2 rounded-full border border-cyan-200 bg-cyan-100 px-3 py-1 text-xs font-medium uppercase tracking-wide text-cyan-700">
              <Sparkles className="size-3.5" />
              Full Stack SEO Platform
            </p>
            <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
              Audit websites, prioritize fixes, and optimize for search and AI engines.
            </h1>
            <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              Built with Next.js, Convex-ready data models, Better Auth routing, Dodo billing hooks, and Cloudflare R2 export support.
            </p>
            <div className="flex flex-wrap gap-2 text-sm text-slate-600">
              <span className="rounded-full bg-white px-3 py-1">27+ SEO checks</span>
              <span className="rounded-full bg-white px-3 py-1">Bulk + Compare tools</span>
              <span className="rounded-full bg-white px-3 py-1">AI Suite (AEO/GEO/PSEO)</span>
            </div>
          </div>
          <Card className="border-cyan-100 bg-white/90 shadow-lg">
            <CardHeader>
              <CardTitle>Run an Instant Audit</CardTitle>
              <CardDescription>Enter any public URL to generate a full report.</CardDescription>
            </CardHeader>
            <CardContent>
              <ScanForm />
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gauge className="size-4 text-cyan-600" />
              Prioritized SEO Issues
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">Critical, warning, and good signals with weighted scoring and evidence.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BrainCircuit className="size-4 text-cyan-600" />
              AI Search Visibility
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">AEO, GEO, and PSEO recommendations from scan outputs with JSON-safe schema.</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="size-4 text-cyan-600" />
              Tools Workspace
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-slate-600">17 integrated tools for metadata generation, analysis, and technical SEO workflows.</CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold text-slate-900">Tool Suite</h2>
          <Link href="/dashboard" className="inline-flex items-center gap-1 text-sm font-medium text-cyan-700">
            Open dashboard
            <ArrowRight className="size-4" />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {TOOL_SLUGS.map((slug) => (
            <Link
              key={slug}
              href={`/${slug}`}
              className="group rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md"
            >
              <p className="font-medium text-slate-900 group-hover:text-cyan-700">{TOOL_CONFIG[slug].title}</p>
              <p className="mt-1 text-sm text-slate-600">{TOOL_CONFIG[slug].description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
