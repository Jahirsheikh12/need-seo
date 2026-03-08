import Link from "next/link";
import { Sparkles, Gauge, BrainCircuit, ArrowRight, CheckCircle2, Zap, Shield, Globe, FileCode, Search, ChevronDown } from "lucide-react";
import { ScanForm } from "@/components/seo/scan-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TOOL_CONFIG, TOOL_SLUGS } from "@/lib/tools";

function FaqItem({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group rounded-2xl border border-border bg-card transition-all hover:shadow-md [&[open]]:shadow-md">
      <summary className="flex cursor-pointer items-center justify-between gap-4 px-6 py-5 text-sm font-semibold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
        {question}
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <div className="px-6 pb-5 text-sm leading-relaxed text-muted-foreground">{answer}</div>
    </details>
  );
}

export default function Home() {
  return (
    <>
      {/* ════════ HERO ════════ */}
      <section className="relative pb-20 pt-16 sm:pb-28 sm:pt-20 lg:pb-32 lg:pt-28">
        {/* Extra gradient blobs for hero area */}
        <div className="pointer-events-none absolute -left-60 top-0 h-[500px] w-[500px] rounded-full bg-emerald-500/[0.07] blur-[120px]" />
        <div className="pointer-events-none absolute -right-40 top-20 h-[400px] w-[400px] rounded-full bg-cyan-500/[0.05] blur-[100px]" />

        <div className="relative grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left */}
          <div className="animate-fade-up space-y-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-4 py-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400">
              <Sparkles className="size-3.5" />
              Full-stack SEO platform
            </div>

            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.5rem] xl:text-6xl">
              Audit any URL.{" "}
              <span className="gradient-text">Get actionable SEO fixes</span>{" "}
              in seconds.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Paste your URL and receive a prioritized list of high-impact SEO issues with AI-powered recommendations. Free to start.
            </p>

            <div className="rounded-2xl border border-border bg-card p-4 shadow-lg sm:p-5">
              <ScanForm />
            </div>

            <div className="flex flex-wrap gap-2 sm:gap-3">
              {[
                { label: "27+ SEO Checks", color: "bg-emerald-500" },
                { label: "Instant Results", color: "bg-teal-500" },
                { label: "17 Free Tools", color: "bg-cyan-500" },
              ].map(({ label, color }) => (
                <span key={label} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-sm">
                  <span className={`size-1.5 rounded-full ${color}`} />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* Right — Mock Dashboard */}
          <div className="animate-fade-up-delay-2 relative hidden lg:block">
            <Card className="relative overflow-hidden border-border/60 shadow-2xl shadow-emerald-500/5">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardDescription>Overall SEO Score</CardDescription>
                  <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">+12 pts</span>
                </div>
                <p className="text-7xl font-extrabold tabular-nums leading-none tracking-tight text-emerald-600 dark:text-emerald-400 xl:text-8xl">94</p>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { count: 2, label: "Critical", bg: "bg-red-50 dark:bg-red-500/10", text: "text-red-600 dark:text-red-400", sub: "text-red-500/60" },
                    { count: 5, label: "Warnings", bg: "bg-amber-50 dark:bg-amber-500/10", text: "text-amber-600 dark:text-amber-400", sub: "text-amber-500/60" },
                    { count: 20, label: "Passed", bg: "bg-emerald-50 dark:bg-emerald-500/10", text: "text-emerald-600 dark:text-emerald-400", sub: "text-emerald-500/60" },
                  ].map(({ count, label, bg, text, sub }) => (
                    <div key={label} className={`rounded-xl ${bg} px-3 py-3 text-center`}>
                      <p className={`text-2xl font-bold tabular-nums ${text}`}>{count}</p>
                      <p className={`mt-0.5 text-xs font-medium ${sub}`}>{label}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  {[
                    { label: "Performance", pct: 92 },
                    { label: "Accessibility", pct: 88 },
                    { label: "Best Practices", pct: 95 },
                  ].map(({ label, pct }) => (
                    <div key={label} className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="font-mono font-medium text-foreground">{pct}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>

              {/* Decorative gradient edge */}
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500" />
            </Card>

            {/* Floating — Live */}
            <div className="absolute -right-3 -top-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-lg">
              <div className="flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
                </span>
                <span className="text-sm font-medium text-foreground">Live audit</span>
              </div>
            </div>

            {/* Floating — Check */}
            <div className="absolute -bottom-3 -left-3 rounded-xl border border-border bg-card px-4 py-2.5 shadow-lg">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald-500" />
                <span className="text-sm font-medium text-foreground">Meta tags optimized</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════ STATS BAR ════════ */}
      <section className="full-bleed border-y border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-border sm:grid-cols-4">
          {[
            { value: "27+", label: "SEO Checks", icon: Shield },
            { value: "17", label: "Free Tools", icon: Zap },
            { value: "3", label: "AI Engines", icon: BrainCircuit },
            { value: "100%", label: "Open Source", icon: Globe },
          ].map(({ value, label, icon: Icon }) => (
            <div key={label} className="flex items-center justify-center gap-3 px-3 py-5 sm:px-6 sm:py-6">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10">
                <Icon className="size-5 text-emerald-500" />
              </div>
              <div className="min-w-0">
                <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{value}</p>
                <p className="truncate text-xs text-muted-foreground">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ════════ FEATURES ════════ */}
      <section className="space-y-12 py-20 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-500">Why choose us</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Everything you need to <span className="gradient-text">rank higher</span>
          </h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">
            Comprehensive SEO auditing, AI-powered insights, and a full toolkit — in one platform.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { icon: Gauge, title: "Prioritized SEO Issues", desc: "Critical, warning, and good signals with weighted scoring and evidence-based recommendations for every check.", accent: "accent-top-cyan", iconBg: "bg-cyan-500/10", iconColor: "text-cyan-500" },
            { icon: BrainCircuit, title: "AI Search Visibility", desc: "AEO, GEO, and PSEO recommendations powered by 3 AI engines. Optimize for both traditional and AI search.", accent: "accent-top-purple", iconBg: "bg-purple-500/10", iconColor: "text-purple-500" },
            { icon: Sparkles, title: "17 Integrated Tools", desc: "Schema generator, meta tags, sitemaps, robots.txt, keyword density, and more — all in one workspace.", accent: "accent-top-amber", iconBg: "bg-amber-500/10", iconColor: "text-amber-500" },
          ].map(({ icon: Icon, title, desc, accent, iconBg, iconColor }) => (
            <Card key={title} className={`${accent} group cursor-default transition-all duration-300 hover:-translate-y-1 hover:shadow-xl`}>
              <CardHeader>
                <div className={`mb-3 flex size-12 items-center justify-center rounded-xl ${iconBg}`}>
                  <Icon className={`size-6 ${iconColor}`} />
                </div>
                <CardTitle className="text-lg">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ════════ HOW IT WORKS ════════ */}
      <section className="py-20 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-500">How it works</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            From URL to actionable insights
          </h2>
          <p className="mt-4 text-muted-foreground sm:text-lg">Get your SEO report in four simple steps.</p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { step: "01", title: "Enter your URL", desc: "Paste any website URL into the scanner. Works with any publicly accessible page.", icon: Globe },
            { step: "02", title: "Instant analysis", desc: "Our engine runs 27+ checks across meta, content, technical, performance, and accessibility.", icon: Gauge },
            { step: "03", title: "AI recommendations", desc: "Get AI-powered AEO, GEO, and PSEO recommendations with actionable fix suggestions.", icon: BrainCircuit },
            { step: "04", title: "Fix and improve", desc: "Use our built-in tools to generate schemas, meta tags, sitemaps, and more.", icon: FileCode },
          ].map(({ step, title, desc, icon: Icon }) => (
            <Card key={step} className="group transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-emerald-500/30">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <span className="gradient-text text-3xl font-extrabold">{step}</span>
                  <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10">
                    <Icon className="size-4 text-emerald-500" />
                  </div>
                </div>
                <CardTitle className="text-base sm:text-lg">{title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ════════ TOOL SUITE ════════ */}
      <section className="space-y-10 pb-20 sm:pb-28">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-emerald-500">Built-in tools</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Your complete SEO toolkit</h2>
            <p className="mt-2 max-w-lg text-muted-foreground">17 integrated tools for metadata generation, analysis, and technical SEO workflows.</p>
          </div>
          <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-500 transition-colors hover:text-emerald-600">
            Open dashboard <ArrowRight className="size-3.5" />
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOL_SLUGS.map((slug) => (
            <Link key={slug} href={`/${slug}`} className="group rounded-2xl border border-border bg-card p-5 ring-1 ring-transparent transition-all duration-300 hover:-translate-y-0.5 hover:border-emerald-500/30 hover:shadow-lg hover:ring-emerald-500/20">
              <p className="font-semibold text-foreground transition-colors group-hover:text-emerald-500">{TOOL_CONFIG[slug].title}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{TOOL_CONFIG[slug].description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* ════════ FAQ ════════ */}
      <section className="mx-auto max-w-3xl space-y-10 pb-16">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-emerald-500">FAQ</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Frequently asked questions</h2>
        </div>

        <div className="space-y-3">
          <FaqItem question="Is this tool free to use?" answer="Yes! The free plan includes 3 scans per month, access to all 17 tools, and basic reporting. Upgrade to Pro or AI plan for unlimited scans, bulk analysis, and AI-powered recommendations." />
          <FaqItem question="What SEO checks are included?" answer="We run 27+ checks across meta tags, content quality, technical SEO, performance, accessibility, and social tags. Each check includes severity rating, score impact, and actionable recommendations." />
          <FaqItem question="How does the AI Suite work?" answer="The AI Suite uses three engines (OpenAI, OpenRouter, and system defaults) to generate AEO (Answer Engine Optimization), GEO (Generative Engine Optimization), and PSEO (Programmatic SEO) recommendations based on your scan results." />
          <FaqItem question="Can I scan any website?" answer="You can scan any publicly accessible URL. Our scanner fetches the page, analyzes the HTML, checks meta tags, validates structured data, and measures key performance metrics." />
          <FaqItem question="What tools are included?" answer="17 tools including Schema Generator, Meta Tags, Open Graph, Robots.txt, Sitemap Generator, SERP Preview, Keyword Density, Hreflang, Redirects, UTM Builder, Word Counter, Disavow Generator, and more." />
        </div>
      </section>
    </>
  );
}
