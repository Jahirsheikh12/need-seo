import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";
import { listScansByUser } from "@/lib/store";

export default async function DashboardPage() {
  const session = await requireAuthSession("/dashboard");
  const { user, usage } = await currentUserContext({ userId: session.userId });
  const scans = await listScansByUser(user.id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-600">Plan: {user.plan} · Monthly usage and scan history</p>
          <p className="text-xs text-slate-500">Signed in as {session.email ?? session.userId}</p>
        </div>
        <Button asChild>
          <Link href="/">Run new scan</Link>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Scans used</CardDescription>
            <CardTitle>{usage.scansUsedThisMonth}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Bulk runs used</CardDescription>
            <CardTitle>{usage.bulkRunsUsedThisMonth}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>AI credits used</CardDescription>
            <CardTitle>{usage.aiCreditsUsedThisMonth}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent scans</CardTitle>
          <CardDescription>Newest report appears first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {scans.length === 0 ? (
            <p className="text-sm text-slate-600">No scans yet. Run your first audit from the home page.</p>
          ) : (
            scans.slice(0, 25).map((scan) => (
              <Link
                key={scan.scanId}
                href={`/results/${scan.scanId}`}
                className="block rounded-xl border border-slate-200 p-4 transition hover:border-cyan-200 hover:bg-cyan-50/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-slate-900">{scan.normalizedUrl}</p>
                  <p className="text-lg font-semibold text-cyan-700">{scan.overallScore}</p>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Critical {scan.summary.critical} · Warnings {scan.summary.warnings} · Passed {scan.summary.passed}
                </p>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
