import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Changes } from "@/components/seo/changes";
import { IssueList } from "@/components/seo/issues";
import { ReportActions } from "@/components/seo/report-actions";
import { ScanForm } from "@/components/seo/scan-form";
import { ReportOverview } from "@/components/seo/score";
import { ScoreHistory } from "@/components/seo/score-history";
import { compareChecks } from "@/lib/seo/compare-checks";
import { getScan, listPageHistory } from "@/lib/store";
import { currentUser } from "@/lib/user-context";

const resultHref = (id: string) => `/results/${id}`;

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

  // Only the owner sees earlier audits; the link itself opens for anyone
  const history = (await currentUser())?.id === report.userId ? await listPageHistory(report.userId, report.normalizedUrl) : [];
  const previous = history.findLast(({ completedAt }) => completedAt < report.completedAt);
  const before = previous && (await getScan(previous.id));
  const { statusCode, responseMs } = report.crawlMeta;
  return (
    <div className="space-y-12">
      <header>
        <h1 className="text-3xl break-words sm:text-4xl">{report.normalizedUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}</h1>
        <p className="mt-3 mb-6 text-muted-foreground">
          Checked {new Date(report.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}. The page answered with status {statusCode} in {responseMs.toLocaleString("en-US")} ms.
        </p>
        <ReportActions scanId={report.scanId} url={report.normalizedUrl} />
      </header>
      <ReportOverview report={report} linked />
      {history.length > 1 ? <section aria-labelledby="history"><h2 id="history" className="mb-4 text-2xl">Score over time</h2><ScoreHistory points={history} href={resultHref} current={report.scanId} /></section> : null}
      {before ? <Changes changes={compareChecks(before.checks, report.checks)} since={before.completedAt} /> : null}
      <IssueList checks={report.checks} pageUrl={report.normalizedUrl} />
    </div>
  );
}
