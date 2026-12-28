import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Reveal } from "@/components/seo/motion";
import { ReportActions } from "@/components/seo/report-actions";
import { ResultsChecksTable } from "@/components/seo/results-checks-table";
import { ReportOverview } from "@/components/seo/score";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getScan } from "@/lib/store";

export default async function ResultsPage({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  const report = await getScan(scanId);
  if (!report) notFound();

  return (
    <div className="space-y-6 pt-10">
      <div className="m-rise">
        <Link href="/" className="group inline-flex items-center gap-1.5 py-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
          <ArrowLeft className="size-4 transition-transform duration-300 ease-spring group-hover:-translate-x-1" />
          Back to scanner
        </Link>
        <h1 className="mt-3 break-words text-2xl font-bold sm:text-3xl">{report.normalizedUrl}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Status {report.crawlMeta.statusCode} in {report.crawlMeta.responseMs.toLocaleString("en-US")} ms
        </p>
      </div>

      <ReportOverview report={report} />

      <Card className="m-rise" style={{ "--d": "120ms" } as React.CSSProperties}>
        <CardHeader>
          <CardTitle>Report actions</CardTitle>
          <CardDescription>Share a public link, download the report, or take it into the AI Suite.</CardDescription>
        </CardHeader>
        <CardContent>
          <ReportActions scanId={report.scanId} />
        </CardContent>
      </Card>

      <Reveal>
        <Card>
          <CardHeader>
            <CardTitle>SEO Checks</CardTitle>
            <CardDescription>Most severe first. Filter by severity or category, or search.</CardDescription>
          </CardHeader>
          <CardContent>
            <ResultsChecksTable checks={report.checks} />
          </CardContent>
        </Card>
      </Reveal>
    </div>
  );
}
