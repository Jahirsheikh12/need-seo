import Link from "next/link";
import { ArrowRight, BrainCircuit, ChevronDown, FileCode, Gauge, Globe } from "lucide-react";
import { ToolArt } from "@/components/seo/art";
import { HeroScanner } from "@/components/seo/hero-scanner";
import { Reveal } from "@/components/seo/motion";
import { Meter, Odometer, SeverityChip, vars } from "@/components/seo/score";
import type { Severity } from "@/lib/contracts";
import { TOOL_CONFIG, TOOL_SLUGS } from "@/lib/tools";

const STATS = [
  { value: 27, suffix: "+", label: "SEO checks" },
  { value: 17, suffix: "", label: "Free tools" },
  { value: 3, suffix: "", label: "AI engines" },
  { value: 100, suffix: "%", label: "Open source" },
];

// `from` is where the row starts before it sorts into place, in rows.
const ISSUES: { title: string; severity: Severity; from: number }[] = [
  { title: "Meta description present", severity: "CRITICAL", from: 2 },
  { title: "Primary H1 exists", severity: "CRITICAL", from: 2 },
  { title: "Canonical URL declared", severity: "WARNING", from: -2 },
  { title: "Site uses HTTPS", severity: "GOOD", from: -2 },
];

const STEPS = [
  { title: "Enter your URL", desc: "Paste any website URL into the scanner. Works with any publicly accessible page.", icon: Globe },
  { title: "Instant analysis", desc: "Our engine runs 27+ checks across meta, content, technical, performance, and accessibility.", icon: Gauge },
  { title: "AI recommendations", desc: "Get AI-powered AEO, GEO, and PSEO recommendations with actionable fix suggestions.", icon: BrainCircuit },
  { title: "Fix and improve", desc: "Use our built-in tools to generate schemas, meta tags, sitemaps, and more.", icon: FileCode },
];

const FAQ = [
  ["Is this tool free to use?", "Yes! The free plan includes 3 scans per month, access to all 17 tools, and basic reporting. Upgrade to Pro or AI plan for unlimited scans, bulk analysis, and AI-powered recommendations."],
  ["What SEO checks are included?", "We run 27+ checks across meta tags, content quality, technical SEO, performance, accessibility, and social tags. Each check includes severity rating, score impact, and actionable recommendations."],
  ["How does the AI Suite work?", "The AI Suite uses three engines (OpenAI, OpenRouter, and system defaults) to generate AEO (Answer Engine Optimization), GEO (Generative Engine Optimization), and PSEO (Programmatic SEO) recommendations based on your scan results."],
  ["Can I scan any website?", "You can scan any publicly accessible URL. Our scanner fetches the page, analyzes the HTML, checks meta tags, validates structured data, and measures key performance metrics."],
  ["What tools are included?", "17 tools including Schema Generator, Meta Tags, Open Graph, Robots.txt, Sitemap Generator, SERP Preview, Keyword Density, Hreflang, Redirects, UTM Builder, Word Counter, Disavow Generator, and more."],
];

function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Reveal className="max-w-2xl">
      <h2 className="text-3xl font-bold sm:text-[2.6rem] sm:leading-[1.1]">{title}</h2>
      {children ? <p className="mt-4 text-muted-foreground sm:text-lg">{children}</p> : null}
    </Reveal>
  );
}

const PANEL = "flex flex-col overflow-hidden rounded-3xl border bg-card p-6 sm:p-8";

export default function Home() {
  return (
    <>
      <HeroScanner>
        <h1 className="m-rise text-[2.6rem] font-bold leading-[1.05] sm:text-6xl lg:text-[3.6rem] xl:text-[4rem]">
          Audit any URL. Get actionable SEO fixes in seconds.
        </h1>
        <p className="m-rise mt-6 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg" style={vars({ "--d": "80ms" })}>
          Paste your URL and receive a prioritized list of high-impact SEO issues with AI-powered recommendations. Free to start.
        </p>
      </HeroScanner>

      <Reveal>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-3xl border bg-border sm:grid-cols-4">
          {STATS.map(({ value, suffix, label }) => (
            <div key={label} className="flex flex-col-reverse gap-1 bg-card px-6 py-7 sm:px-8">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-4xl font-bold leading-[1.15] tracking-tight"><Odometer value={value} />{suffix}</dd>
            </div>
          ))}
        </dl>
      </Reveal>

      <section className="space-y-12 py-24 sm:py-32">
        <SectionHead title="Everything you need to rank higher">
          Comprehensive SEO auditing, AI-powered insights, and a full toolkit in one platform.
        </SectionHead>

        <Reveal replay className="grid gap-4 lg:grid-cols-5 lg:grid-rows-2">
          <div className={`${PANEL} lg:col-span-3 lg:row-span-2`}>
            <h3 className="text-xl font-bold sm:text-2xl">Prioritized SEO issues</h3>
            <p className="mt-2 max-w-md leading-relaxed text-muted-foreground">
              Critical, warning, and good signals with weighted scoring and evidence-based recommendations for every check.
            </p>
            <ul aria-hidden className="mt-auto space-y-2.5 pt-10">
              {ISSUES.map(({ title, severity, from }, i) => (
                <li
                  key={title}
                  className="m-slide flex h-16 items-center justify-between gap-3 rounded-2xl border bg-background px-4 text-sm font-medium sm:px-5 sm:text-base"
                  style={vars({ "--dy": `calc(${from} * (100% + 0.625rem))`, "--d": `${450 + i * 60}ms` })}
                >
                  <span className="truncate">{title}</span>
                  <SeverityChip severity={severity} />
                </li>
              ))}
            </ul>
          </div>

          <div className={`${PANEL} lg:col-span-2`}>
            <h3 className="text-xl font-bold">AI search visibility</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              AEO, GEO, and PSEO recommendations powered by 3 AI engines. Optimize for both traditional and AI search.
            </p>
            <div aria-hidden className="mt-auto space-y-3 pt-6">
              {([["AEO", 82], ["GEO", 64], ["PSEO", 71]] as const).map(([name, score], i) => (
                <div key={name} className="grid grid-cols-[3rem_1fr] items-center gap-3 text-sm font-semibold">
                  {name}
                  <Meter percent={score} delay={300 + i * 100} />
                </div>
              ))}
            </div>
          </div>

          <div className={`${PANEL} lg:col-span-2`}>
            <h3 className="text-xl font-bold">17 integrated tools</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Schema generator, meta tags, sitemaps, robots.txt, keyword density, and more, all in one workspace.
            </p>
            <div className="mt-auto flex gap-3 pt-6">
              {(["schema", "vitals", "hreflang"] as const).map((slug) => (
                <span key={slug} className="min-w-0 flex-1 rounded-xl bg-muted/60 p-2"><ToolArt slug={slug} /></span>
              ))}
            </div>
          </div>
        </Reveal>
      </section>

      <section className="space-y-14 pb-24 sm:pb-32">
        <SectionHead title="From URL to actionable insights">Get your SEO report in four simple steps.</SectionHead>
        <Reveal>
          <ol className="relative grid gap-10 lg:grid-cols-4 lg:gap-8">
            <li aria-hidden className="absolute bottom-10 left-7 top-7 w-px lg:bottom-auto lg:left-7 lg:right-[calc(25%-3.5rem)] lg:h-px lg:w-auto">
              <span className="block size-full bg-border" />
              <span className="m-fade absolute inset-0 origin-top-left bg-primary lg:hidden" />
              <span className="m-grow-x absolute inset-0 hidden bg-primary lg:block" style={{ animationDuration: "1.8s" }} />
            </li>
            {STEPS.map(({ title, desc, icon: Icon }, i) => (
              <li key={title} className="relative grid grid-cols-[3.5rem_1fr] gap-x-5 lg:block">
                <span className="m-pop grid size-14 place-items-center rounded-2xl border bg-card text-primary" style={vars({ "--d": `${i * 380}ms` })}>
                  <Icon className="size-6" />
                </span>
                <div className="lg:mt-6">
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="space-y-12 pb-24 sm:pb-32">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHead title="Your complete SEO toolkit">
            17 integrated tools for metadata generation, analysis, and technical SEO workflows.
          </SectionHead>
          <Link href="/dashboard" className="group inline-flex shrink-0 items-center gap-1.5 py-2 text-sm font-semibold text-primary">
            Open dashboard <ArrowRight className="size-4 transition-transform duration-300 ease-spring group-hover:translate-x-1" />
          </Link>
        </div>

        <Reveal replay className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOOL_SLUGS.map((slug) => (
            <Link key={slug} href={`/${slug}`} className="group flex flex-col rounded-3xl border bg-card p-3 outline-none transition-[border-color,translate] duration-300 ease-spring hover:-translate-y-1 hover:border-primary/50 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20">
              <span className="grid place-items-center rounded-2xl bg-muted/60 py-5"><ToolArt slug={slug} className="h-28" /></span>
              <span className="px-3 pb-3 pt-4">
                <span className="block font-bold transition-colors group-hover:text-primary">{TOOL_CONFIG[slug].title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{TOOL_CONFIG[slug].description}</span>
              </span>
            </Link>
          ))}
          <Link href="#scan" className="group flex min-h-48 flex-col justify-between rounded-3xl bg-foreground p-6 text-background outline-none transition-[translate] duration-300 ease-spring hover:-translate-y-1 focus-visible:ring-4 focus-visible:ring-primary/40">
            <span className="text-2xl font-bold leading-tight tracking-tight">Not sure which tool you need? Start with an audit.</span>
            <span className="inline-flex items-center gap-1.5 font-semibold">
              Audit a page <ArrowRight className="size-4 transition-transform duration-300 ease-spring group-hover:translate-x-1" />
            </span>
          </Link>
        </Reveal>
      </section>

      <section className="grid gap-10 lg:grid-cols-[1fr_1.7fr] lg:gap-16">
        <SectionHead title="Frequently asked questions" />
        <Reveal className="divide-y border-y">
          {FAQ.map(([question, answer]) => (
            <details key={question} name="faq" className="faq group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-lg py-5 text-base font-semibold outline-none transition-colors hover:text-primary focus-visible:ring-4 focus-visible:ring-primary/20 sm:text-lg [&::-webkit-details-marker]:hidden">
                {question}
                <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform duration-500 ease-spring group-open:rotate-180" />
              </summary>
              <p className="max-w-2xl pb-6 leading-relaxed text-muted-foreground">{answer}</p>
            </details>
          ))}
        </Reveal>
      </section>
    </>
  );
}
