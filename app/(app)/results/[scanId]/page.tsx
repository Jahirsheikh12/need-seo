import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IssueList } from "@/components/seo/issues";
import { ReportActions } from "@/components/seo/report-actions";
import { ScanForm } from "@/components/seo/scan-form";
import { ReportOverview } from "@/components/seo/score";
import { getScan } from "@/lib/store";

export const metadata: Metadata = { title: "Report", robots: { index: false } };

export default async function ResultsPage({ params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  const report = await getScan(scanId);
  if (!report) notFound();

  if (report.status === "FAILED") {
    const reason = report.checks[0]?.description;
    return (
      <div className="max-w-xl">
        <h1 className="text-4xl sm:text-5xl">We couldn&apos;t open this page</h1>
        <p className="mt-4 break-words text-muted-foreground">{report.normalizedUrl}</p>
        <p className="mt-6 rounded-lg bg-bad/8 px-4 py-3 text-bad">{/ENOTFOUND|EAI_AGAIN/.test(reason ?? "") ? "No site answers at this address." : (reason ?? "The page didn't answer.")}</p>
        <p className="mt-6 mb-5">Check the address, and make sure the page opens without signing in. Then try again.</p>
        <ScanForm defaultUrl={report.url} />
      </div>
    );
  }

  const { statusCode, responseMs } = report.crawlMeta;
  return (
    <div className="space-y-12">
      <header>
        <h1 className="text-3xl break-words sm:text-4xl">{report.normalizedUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}</h1>
        <p className="mt-3 mb-6 text-muted-foreground">
          Checked {new Date(report.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. The page answered with status {statusCode} in {responseMs.toLocaleString("en-US")} ms.
        </p>
        <ReportActions scanId={report.scanId} />
      </header>
      <ReportOverview report={report} linked />
      <IssueList checks={report.checks} pageUrl={report.normalizedUrl} />
    </div>
  );
}
