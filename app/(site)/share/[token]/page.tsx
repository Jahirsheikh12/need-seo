import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandHeader } from "@/components/seo/brand-header";
import { IssueList } from "@/components/seo/issues";
import { ReportOverview } from "@/components/seo/score";
import { reportBrand } from "@/lib/brand";
import { getScan, getShareToken } from "@/lib/store";

export const metadata: Metadata = { title: "Shared report", robots: { index: false } };

export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await getShareToken(token);
  if (!shared) notFound();
  const report = await getScan(shared.scanId);
  if (!report) notFound();

  const brand = await reportBrand(report.userId);

  return (
    <div className="mx-auto max-w-5xl space-y-12">
      {brand ? <BrandHeader brand={brand} /> : null}
      <header>
        <h1 className="text-3xl break-words sm:text-5xl">Audit of {report.normalizedUrl.replace(/^https?:\/\//, "").replace(/\/$/, "")}</h1>
        <p className="mt-4 text-muted-foreground">
          Checked {new Date(report.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}
        </p>
      </header>
      <ReportOverview report={report} linked />
      <IssueList checks={report.checks} pageUrl={report.normalizedUrl} />
    </div>
  );
}
