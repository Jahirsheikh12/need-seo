import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ReportActions } from "@/components/seo/report-actions";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getScan } from "@/lib/store";

function severityVariant(severity: string): "default" | "secondary" | "destructive" | "outline" {
  if (severity === "CRITICAL") return "destructive";
  if (severity === "WARNING") return "secondary";
  return "default";
}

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
          <CardDescription>Deterministic checks with severity and recommendations.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Check</TableHead>
                <TableHead>Severity</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Impact</TableHead>
                <TableHead>Recommendation</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {report.checks.map((check) => (
                <TableRow key={check.key}>
                  <TableCell className="font-medium">{check.title}</TableCell>
                  <TableCell>
                    <Badge variant={severityVariant(check.severity)}>{check.severity}</Badge>
                  </TableCell>
                  <TableCell>{check.category}</TableCell>
                  <TableCell>{check.scoreImpact}</TableCell>
                  <TableCell className="max-w-80 whitespace-normal text-slate-600">{check.recommendation}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
