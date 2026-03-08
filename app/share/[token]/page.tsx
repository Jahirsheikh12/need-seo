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

  const score = report.overallScore;

  return (
    <div className="space-y-8 pt-8">
      <Card className="accent-top-emerald">
        <CardHeader>
          <CardTitle className="text-xl">Shared SEO Report</CardTitle>
          <CardDescription className="font-mono text-xs">{report.normalizedUrl}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 sm:grid-cols-4">
            <div className="flex flex-col items-center gap-2">
              <div className="relative size-24">
                <svg className="size-24 -rotate-90" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" strokeWidth="8" className="text-muted/30" />
                  <circle cx="60" cy="60" r="52" fill="none" strokeWidth="8" strokeLinecap="round" className="text-emerald-500 animate-score" strokeDasharray={`${(score / 100) * 326.73} 326.73`} />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center text-2xl font-extrabold font-mono tabular-nums text-emerald-500">{score}</span>
              </div>
              <p className="text-xs text-muted-foreground">Score</p>
            </div>
            <div className="space-y-1 border-l-4 border-l-red-500 pl-4">
              <p className="text-xs text-muted-foreground">Critical</p>
              <p className="text-4xl font-bold tabular-nums font-mono text-red-500">{report.summary.critical}</p>
            </div>
            <div className="space-y-1 border-l-4 border-l-amber-500 pl-4">
              <p className="text-xs text-muted-foreground">Warnings</p>
              <p className="text-4xl font-bold tabular-nums font-mono text-amber-500">{report.summary.warnings}</p>
            </div>
            <div className="space-y-1 border-l-4 border-l-emerald-500 pl-4">
              <p className="text-xs text-muted-foreground">Passed</p>
              <p className="text-4xl font-bold tabular-nums font-mono text-emerald-500">{report.summary.passed}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top Findings</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {report.checks.slice(0, 12).map((check) => (
            <div key={check.key} className="rounded-xl border px-4 py-3 transition-all duration-200 hover:bg-accent/50 hover:shadow-sm">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="font-medium text-foreground">{check.title}</p>
                <Badge variant={variantForSeverity(check.severity)}>{check.severity}</Badge>
              </div>
              <p className="text-sm text-muted-foreground">{check.recommendation}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
