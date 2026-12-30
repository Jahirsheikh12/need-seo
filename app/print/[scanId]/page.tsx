import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandHeader } from "@/components/seo/brand-header";
import { PrintButton } from "@/components/seo/print-button";
import { levelOf, LEVELS, ReportOverview } from "@/components/seo/score";
import { reportBrand } from "@/lib/brand";
import { getScan } from "@/lib/store";

type Props = { params: Promise<{ scanId: string }> };

const bare = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

/** The browser suggests this title as the file's name. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const report = await getScan((await params).scanId);
  return { title: { absolute: report ? `SEO report for ${bare(report.normalizedUrl)}` : "Report" }, robots: { index: false } };
}

/** A report on paper. The browser makes the PDF, so every script prints the way it looks on screen. */
export default async function PrintPage({ params }: Props) {
  const report = await getScan((await params).scanId);
  if (!report || report.status === "FAILED") notFound();
  const brand = await reportBrand(report.userId);

  return (
    <main className="light min-h-screen bg-background text-foreground [print-color-adjust:exact]">
      <div className="mx-auto max-w-4xl px-6 py-8 print:max-w-none print:p-0">
        <div className="mb-8 flex flex-wrap items-center gap-4 rounded-lg bg-muted p-4 print:hidden">
          <PrintButton />
          <p>Choose &quot;Save as PDF&quot; as the printer.</p>
        </div>
        {brand ? <BrandHeader brand={brand} /> : null}
        <h1 className="text-3xl break-words">SEO report for {bare(report.normalizedUrl)}</h1>
        <p className="mt-2 mb-6 text-muted-foreground">Checked {new Date(report.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
        <ReportOverview report={report} />
        {LEVELS.map(({ level, label }) => {
          const checks = report.checks.filter((check) => levelOf(check) === level).sort((a, b) => b.scoreImpact - a.scoreImpact);
          if (!checks.length) return null;
          return (
            <section key={level} className="mt-8">
              <h2 className="text-2xl break-after-avoid">{label} <span className="tabular-nums">{checks.length}</span></h2>
              {level === "passed" ? <p className="mt-2">{checks.map(({ title }) => title).join(", ")}.</p> : (
                <ul className="mt-3 divide-y border-y">
                  {checks.map((check) => (
                    <li key={check.key} className="break-inside-avoid py-3">
                      <p className="flex justify-between gap-6 font-medium"><span>{check.recommendation}</span><span className="tabular-nums">−{check.scoreImpact}</span></p>
                      <p className="mt-0.5 break-words text-muted-foreground">{check.description}</p>
                      {(check.evidence ?? []).filter((item) => !/^\d+$/.test(item) && !check.description.includes(item)).map((item) => <p key={item} className="mt-1 font-mono text-xs break-all">{item}</p>)}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
