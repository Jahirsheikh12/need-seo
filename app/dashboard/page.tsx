import Link from "next/link";
import { AiPreferencesForm } from "@/components/seo/ai-preferences-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { resolveAiProviderConfig } from "@/lib/ai/provider";
import { requireAuthSession } from "@/lib/auth-session";
import { env } from "@/lib/env";
import { currentUserContext } from "@/lib/user-context";
import { listAsyncJobsByUser, listBulkJobsByUser, listCompareJobsByUser, listScansByUser } from "@/lib/store";

export default async function DashboardPage() {
  const session = await requireAuthSession("/dashboard");
  const { user, usage } = await currentUserContext({ userId: session.userId });
  const [scans, bulkJobs, compareJobs, asyncJobs] = await Promise.all([
    listScansByUser(user.id),
    listBulkJobsByUser(user.id),
    listCompareJobsByUser(user.id),
    listAsyncJobsByUser(user.id),
  ]);
  const effectiveAi = resolveAiProviderConfig(
    {
      aiProvider: env.aiProvider,
      aiModel: env.aiModel,
      openAiApiKey: env.openAiApiKey,
      openAiModel: env.openAiModel,
      openRouterApiKey: env.openRouterApiKey,
      openRouterModel: env.openRouterModel,
      openRouterSiteUrl: env.openRouterSiteUrl,
      openRouterAppName: env.openRouterAppName,
    },
    user.aiPreferences,
  );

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
          <CardTitle>AI Provider Settings</CardTitle>
          <CardDescription>
            Override the deployment default per account. Use OpenRouter here if you want a free model without changing env vars.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AiPreferencesForm
            initialPreferences={user.aiPreferences}
            effectiveProvider={effectiveAi.provider}
            effectiveModel={effectiveAi.model}
          />
        </CardContent>
      </Card>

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

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Bulk Jobs</CardTitle>
            <CardDescription>Most recent bulk scan runs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bulkJobs.length === 0 ? (
              <p className="text-sm text-slate-600">No bulk jobs yet.</p>
            ) : (
              bulkJobs.slice(0, 10).map((job) => (
                <div key={job.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="text-sm font-medium text-slate-900">
                    {job.status} · {job.summary.completed}/{job.summary.total} completed
                  </p>
                  <p className="text-xs text-slate-500">
                    Failed: {job.summary.failed} · Partial reports: {job.summary.partial}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Compare Jobs</CardTitle>
            <CardDescription>Most recent comparison runs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {compareJobs.length === 0 ? (
              <p className="text-sm text-slate-600">No compare jobs yet.</p>
            ) : (
              compareJobs.slice(0, 10).map((job) => (
                <div key={job.id} className="rounded-xl border border-slate-200 p-3">
                  <p className="text-sm font-medium text-slate-900">{job.status}</p>
                  <p className="text-xs text-slate-500">URLs: {job.urls.length} · Winner scan: {job.winnerScanId ?? "N/A"}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Async Jobs</CardTitle>
          <CardDescription>Queued/running/retry job orchestration state.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {asyncJobs.length === 0 ? (
            <p className="text-sm text-slate-600">No async jobs yet.</p>
          ) : (
            asyncJobs.slice(0, 12).map((job) => (
              <div key={job.id} className="rounded-xl border border-slate-200 p-3">
                <p className="text-sm font-medium text-slate-900">
                  {job.type} · {job.status}
                </p>
                <p className="text-xs text-slate-500">
                  Attempts: {job.attempts}/{job.maxAttempts} · Next run: {new Date(job.nextRunAt).toLocaleString()}
                </p>
                {job.lastError ? <p className="mt-1 text-xs text-red-600">{job.lastError}</p> : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
