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

  return (
    <div className="space-y-6">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900">
        <ArrowLeft className="size-4" />
        Back to scanner
      </Link>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardDescription>Overall score</CardDescription>
            <CardTitle className="text-4xl text-cyan-700">{report.overallScore}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="md:col-span-1">
          <CardHeader>
            <CardDescription>Critical</CardDescription>
            <CardTitle>{report.summary.critical}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="md:col-span-1">
          <CardHeader>
            <CardDescription>Warnings</CardDescription>
            <CardTitle>{report.summary.warnings}</CardTitle>
          </CardHeader>
        </Card>
        <Card className="md:col-span-1">
          <CardHeader>
            <CardDescription>Passed</CardDescription>
            <CardTitle>{report.summary.passed}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Report actions</CardTitle>
          <CardDescription>{report.normalizedUrl}</CardDescription>
        </CardHeader>
        <CardContent>
          <ReportActions scanId={report.scanId} />
        </CardContent>
      </Card>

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
