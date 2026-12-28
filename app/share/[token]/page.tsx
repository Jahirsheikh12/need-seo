import { notFound } from "next/navigation";
import { Reveal } from "@/components/seo/motion";
import { ReportOverview, SeverityChip, bySeverity } from "@/components/seo/score";
import { getScan, getShareToken } from "@/lib/store";

export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await getShareToken(token);
  if (!shared) notFound();
  const report = await getScan(shared.scanId);
  if (!report) notFound();

  return (
    <div className="space-y-10 pt-10">
      <div className="m-rise">
        <h1 className="text-3xl font-bold sm:text-4xl">Shared SEO Report</h1>
        <p className="mt-2 break-all text-muted-foreground">{report.normalizedUrl}</p>
      </div>

      <ReportOverview report={report} />

      <section className="space-y-5">
        <h2 className="text-2xl font-bold">Top Findings</h2>
        <Reveal className="grid gap-3 md:grid-cols-2">
          {[...report.checks].sort(bySeverity).slice(0, 12).map((check) => (
            <div key={check.key} className="rounded-2xl border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold tracking-normal">{check.title}</h3>
                <SeverityChip severity={check.severity} />
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{check.recommendation}</p>
            </div>
          ))}
        </Reveal>
      </section>
    </div>
  );
}
