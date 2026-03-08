import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ReportActions } from "@/components/seo/report-actions";
import { ResultsChecksTable } from "@/components/seo/results-checks-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getScan } from "@/lib/store";

export default async function ResultsPage({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  const report = await getScan(scanId);
  if (!report) notFound();

  const score = report.overallScore;

  return (
    <div className="space-y-8 pt-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-emerald-500"
      >
        <ArrowLeft className="size-3.5" />
        Back to scanner
      </Link>

      {/* Score overview */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* Score ring */}
        <Card className="sm:col-span-2 lg:col-span-1 accent-top-emerald">
          <CardHeader className="items-center text-center">
            <CardDescription>Overall score</CardDescription>
            <div className="pt-2">
              <div className="relative mx-auto size-32">
                <svg className="size-32 -rotate-90" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/30" />
                  <circle
                    cx="60" cy="60" r="52" fill="none" strokeWidth="8" strokeLinecap="round"
                    className="text-emerald-500 animate-score"
                    strokeDasharray={`${(score / 100) * 326.73} 326.73`}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-4xl font-extrabold tabular-nums font-mono text-emerald-500">{score}</span>
                </div>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Severity cards */}
        {[
          { label: "Critical", value: report.summary.critical, border: "border-l-4 border-l-red-500", color: "text-red-500" },
          { label: "Warnings", value: report.summary.warnings, border: "border-l-4 border-l-amber-500", color: "text-amber-500" },
          { label: "Passed", value: report.summary.passed, border: "border-l-4 border-l-emerald-500", color: "text-emerald-500" },
        ].map(({ label, value, border, color }) => (
          <Card key={label} className={border}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <p className={`text-4xl font-bold tabular-nums font-mono ${color}`}>{value}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* URL + Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Report actions</CardTitle>
          <CardDescription className="font-mono text-xs">{report.normalizedUrl}</CardDescription>
        </CardHeader>
        <CardContent>
          <ReportActions scanId={report.scanId} />
        </CardContent>
      </Card>

      {/* Checks table */}
      <Card>
        <CardHeader>
          <CardTitle>SEO Checks</CardTitle>
          <CardDescription>Deterministic checks with severity, category, and search filters.</CardDescription>
        </CardHeader>
        <CardContent>
          <ResultsChecksTable checks={report.checks} />
        </CardContent>
      </Card>
    </div>
  );
}
