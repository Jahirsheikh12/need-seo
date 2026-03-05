import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getScan, getShareToken } from "@/lib/store";

function variantForSeverity(severity: string): "default" | "secondary" | "destructive" | "outline" {
  if (severity === "CRITICAL") return "destructive";
  if (severity === "WARNING") return "secondary";
  return "default";
}

export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await getShareToken(token);
  if (!shared) notFound();
  const report = await getScan(shared.scanId);
  if (!report) notFound();

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Shared SEO Report</CardTitle>
          <CardDescription>{report.normalizedUrl}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Score</p>
            <p className="text-2xl font-semibold text-cyan-700">{report.overallScore}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Critical</p>
            <p className="text-2xl font-semibold">{report.summary.critical}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Warnings</p>
            <p className="text-2xl font-semibold">{report.summary.warnings}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Passed</p>
            <p className="text-2xl font-semibold">{report.summary.passed}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top Findings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {report.checks.slice(0, 12).map((check) => (
            <div key={check.key} className="rounded-lg border border-slate-200 p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="font-medium text-slate-900">{check.title}</p>
                <Badge variant={variantForSeverity(check.severity)}>{check.severity}</Badge>
              </div>
              <p className="text-sm text-slate-600">{check.recommendation}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
