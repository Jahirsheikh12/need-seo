import type { Metadata } from "next";
import Link from "next/link";
import { ToolArt } from "@/components/seo/art";
import { EXAMPLE } from "@/components/seo/example-report";
import { PLANS } from "@/components/seo/plans";
import { PricingGrid } from "@/components/seo/pricing-grid";
import { ReportTour } from "@/components/seo/report-tour";
import { ScanForm } from "@/components/seo/scan-form";
import { CATEGORIES, ReportOverview, vars } from "@/components/seo/score";
import { SiteFooter } from "@/components/seo/site-footer";
import { SiteHeader } from "@/components/seo/site-header";
import { TOOL_GROUPS } from "@/components/seo/tool-nav";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const STATEMENT = "Every check says what it found on your page, how many points it cost and what to change. When a tool can write the fix, it is one click away.".split(" ");

const AI_SCORES = [
  ["AEO", "Answer engines"],
  ["GEO", "Generative search"],
  ["PSEO", "Pages built from data"],
];

const FAQ = [
  ["What does an audit check?", "36 things in six groups: title and description, content, technical setup, performance, accessibility and social sharing."],
  ["How is the score worked out?", "A page starts at 100. Each failed check takes off a set number of points, and the report shows how many."],
  ["Which pages can I audit?", "Any page that opens without a login. Private and local network addresses are refused."],
  ["Does an audit change my site?", "No. It reads the page and looks for your robots.txt and sitemap.xml. It writes nothing."],
  ["Does it see content added by JavaScript?", "No. It reads the HTML your server sends, so text that a script adds later isn't counted."],
  ["Do I need an account?", "Not for three audits a month. An account keeps your reports together on a dashboard."],
];

function Wire({ delay = "0ms" }: { delay?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="mx-auto size-10 rotate-90 text-primary lg:size-12 lg:rotate-0">
      <path d="M0 24H48" stroke="currentColor" strokeWidth="2" className="m-flow" style={vars({ "--d": delay })} />
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="content">
        <section id="audit" data-enter className="hero screen flex flex-col !pb-6 sm:!pb-10">
          <div className="wrap flex flex-1 flex-col">
            <div className="hero-text text-center">
              <h1 className="h1 m-rise">SEO audits that tell you what to fix</h1>
              <p className="m-rise mx-auto mt-5 max-w-2xl text-lg" style={vars({ "--d": "80ms" })}>
                Enter a page address. My SEO runs 36 checks, shows the points each problem costs and lists the fixes in order.
              </p>
              <div className="m-rise mx-auto mt-5 max-w-xl" style={vars({ "--d": "160ms" })}>
                <ScanForm note="3 audits a month are free. No account needed." />
              </div>
            </div>
            <div className="m-rise mt-6 flex flex-1 items-center rounded-2xl bg-ground p-4 sm:p-8" style={vars({ "--d": "240ms" })}>
              <div data-ui className="mx-auto w-full max-w-5xl overflow-hidden rounded-lg border border-foreground/10 bg-card">
                <p className="border-b px-5 py-3 text-[15px]">Report for example.com</p>
                {/* Below xl the category scores would push the report off the first screen */}
                <div className="[&>div]:rounded-none [&>div]:border-0 max-xl:[&>div]:grid-cols-2 max-xl:[&>div>div:last-child]:hidden max-xl:[&>div>ul]:border-t-0 max-xl:[&>div>ul]:border-l max-sm:[&>div>div]:p-3 max-sm:[&>div>ul]:p-3">
                  <ReportOverview report={EXAMPLE} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="report" className="screen">
          <div className="wrap">
            <h2 className="h2">An audit report, costliest problem first</h2>
            <p className="mt-4 mb-8 max-w-2xl text-lg">This is the audit of example.com. Pick a row to see what the check found and what it cost.</p>
            <ReportTour />
          </div>
        </section>

        <section data-moment="word-highlight" className="screen flex items-center bg-muted max-sm:min-h-0">
          <div className="wrap">
            <h2 className="statement max-w-6xl text-4xl leading-[1.15] sm:text-5xl lg:text-[4.25rem] lg:leading-[1.15]">
              {STATEMENT.map((word, i) => <span key={i} style={vars({ "--i": i / STATEMENT.length })}>{word} </span>)}
            </h2>
          </div>
        </section>

        <section id="tools" className="screen bg-muted">
          <div className="wrap">
            <h2 className="h2">17 SEO tools for the fixes</h2>
            <p className="mt-4 max-w-2xl text-lg">Write the missing tag, build the file or check the text, then copy the result into your site.</p>
            <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
              {TOOL_GROUPS.map(({ title, tools }) => (
                <div key={title}>
                  <div className="grid aspect-[4/3] place-items-center rounded-2xl bg-card"><ToolArt slug={tools[0].slug} className="w-5/6" /></div>
                  <h3 className="mt-5 text-xl lg:text-2xl">{title}</h3>
                  <ul className="mt-1">
                    {tools.map(({ slug, label }) => (
                      <li key={slug}><Link href={`/${slug}`} className="flex min-h-11 items-center"><span className="draw">{label}</span></Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="ai-search" className="screen">
          <div className="wrap grid items-start gap-12 lg:grid-cols-12 lg:gap-6">
            <div className="lg:col-span-5 lg:pr-10">
              <h2 className="h2">AI that reads your page and writes the fixes</h2>
              <p className="mt-5 text-lg">Your page&apos;s text and its costliest problems go to a model from OpenAI or OpenRouter. It writes a title, description, answers and schema to paste in, and scores the page for AI search.</p>
              <Button asChild variant="outline" size="lg" className="mt-8 w-full sm:w-auto"><Link href="/ai-suite">Open AI search</Link></Button>
            </div>
            <div data-diagram className="grid items-center rounded-2xl bg-ground p-5 sm:p-8 lg:col-span-7 lg:min-h-150 lg:grid-cols-[1fr_auto_auto_auto_1fr]">
              <ul className="grid grid-cols-2 gap-2 lg:grid-cols-1 lg:self-stretch">
                {Object.values(CATEGORIES).map((label) => <li key={label} className="flex min-h-12 items-center rounded-lg bg-card px-4 py-2 text-[15px] leading-snug">{label}</li>)}
              </ul>
              <Wire />
              <p className="rounded-lg bg-primary px-5 py-6 text-center font-display text-xl text-primary-foreground">AI model</p>
              <Wire delay="-450ms" />
              <ul className="grid gap-2 lg:self-stretch">
                {AI_SCORES.map(([name, meaning]) => (
                  <li key={name} className="flex flex-col justify-center rounded-lg bg-card px-4 py-3"><span className="block font-display text-2xl">{name}</span><span className="text-[15px]">{meaning}</span></li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="pricing" className="screen bg-muted">
          <div className="wrap">
            <h2 className="h2 mb-10">Plans for one page or a whole site</h2>
            <PricingGrid plans={PLANS} />
          </div>
        </section>

        <section id="questions" className="screen bg-muted">
          <div className="wrap">
            <h2 className="h2">Questions about audits</h2>
            <dl className="mt-10 grid gap-x-16 gap-y-8 md:grid-cols-2 lg:gap-y-12">
              {FAQ.map(([question, answer]) => (
                <div key={question} className="border-t border-foreground/15 pt-5">
                  <dt className="font-display text-xl tracking-tight lg:text-2xl">{question}</dt>
                  <dd className="mt-3 max-w-prose text-lg">{answer}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      <SiteFooter closing />
    </>
  );
}
