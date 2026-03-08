import Link from "next/link";
import { Search, Activity, Zap, Brain } from "lucide-react";
import { AiPreferencesForm } from "@/components/seo/ai-preferences-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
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
    <div className="space-y-8 pt-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Dashboard</h1>
          <div className="mt-2 flex items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">
              {user.plan}
            </span>
            <span className="text-sm text-muted-foreground">{session.email ?? session.userId}</span>
          </div>
        </div>
        <Button asChild size="lg">
          <Link href="/" className="gap-2">
            <Zap className="size-4" />
            New scan
          </Link>
        </Button>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Scans used", value: usage.scansUsedThisMonth, icon: Search, accent: "accent-top-cyan", iconBg: "bg-cyan-500/10", iconColor: "text-cyan-500" },
          { label: "Bulk runs", value: usage.bulkRunsUsedThisMonth, icon: Activity, accent: "accent-top-purple", iconBg: "bg-purple-500/10", iconColor: "text-purple-500" },
          { label: "AI credits", value: usage.aiCreditsUsedThisMonth, icon: Brain, accent: "accent-top-amber", iconBg: "bg-amber-500/10", iconColor: "text-amber-500" },
        ].map(({ label, value, icon: Icon, accent, iconBg, iconColor }) => (
          <Card key={label} className={accent}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardDescription>{label}</CardDescription>
                <div className={`flex size-10 items-center justify-center rounded-xl ${iconBg}`}>
                  <Icon className={`size-5 ${iconColor}`} />
                </div>
              </div>
              <p className="text-4xl font-bold tabular-nums font-mono text-foreground">{value}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      {/* AI Provider */}
      <Card>
        <CardHeader>
          <CardTitle>AI Provider Settings</CardTitle>
          <CardDescription>Override the deployment default per account.</CardDescription>
        </CardHeader>
        <CardContent>
          <AiPreferencesForm
            initialPreferences={user.aiPreferences}
            effectiveProvider={effectiveAi.provider}
            effectiveModel={effectiveAi.model}
          />
        </CardContent>
      </Card>

      {/* Recent scans */}
      <Card>
        <CardHeader>
          <CardTitle>Recent scans</CardTitle>
          <CardDescription>Newest report appears first.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {scans.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Search className="size-5" /></EmptyMedia>
                <EmptyTitle>No scans yet</EmptyTitle>
                <EmptyDescription>Run your first audit from the home page.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            scans.slice(0, 25).map((scan) => (
              <Link
                key={scan.scanId}
                href={`/results/${scan.scanId}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-border px-5 py-4 ring-1 ring-transparent transition-all duration-200 hover:border-emerald-500/20 hover:bg-accent/50 hover:ring-emerald-500/10 hover:shadow-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{scan.normalizedUrl}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Critical {scan.summary.critical} · Warnings {scan.summary.warnings} · Passed {scan.summary.passed}
                  </p>
                </div>
                <span className="shrink-0 rounded-xl bg-emerald-500/10 px-3 py-1.5 text-lg font-bold tabular-nums font-mono text-emerald-600 dark:text-emerald-400">
                  {scan.overallScore}
                </span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      {/* Bulk + Compare */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Bulk Jobs</CardTitle>
            <CardDescription>Most recent bulk scan runs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {bulkJobs.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon"><Activity className="size-5" /></EmptyMedia>
                  <EmptyTitle>No bulk jobs yet</EmptyTitle>
                  <EmptyDescription>Run a bulk scan to see results here.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              bulkJobs.slice(0, 10).map((job) => (
                <div key={job.id} className="rounded-xl border px-4 py-3 transition-colors hover:bg-accent/50">
                  <p className="text-sm font-medium text-foreground">
                    {job.status} · {job.summary.completed}/{job.summary.total} completed
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Failed: {job.summary.failed} · Partial: {job.summary.partial}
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
          <CardContent className="space-y-2">
            {compareJobs.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon"><Activity className="size-5" /></EmptyMedia>
                  <EmptyTitle>No compare jobs yet</EmptyTitle>
                  <EmptyDescription>Run a comparison to see results here.</EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              compareJobs.slice(0, 10).map((job) => (
                <div key={job.id} className="rounded-xl border px-4 py-3 transition-colors hover:bg-accent/50">
                  <p className="text-sm font-medium text-foreground">{job.status}</p>
                  <p className="text-xs text-muted-foreground">URLs: {job.urls.length} · Winner: {job.winnerScanId ?? "N/A"}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Async jobs */}
      <Card>
        <CardHeader>
          <CardTitle>Async Jobs</CardTitle>
          <CardDescription>Queued/running/retry job orchestration state.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {asyncJobs.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyMedia variant="icon"><Activity className="size-5" /></EmptyMedia>
                <EmptyTitle>No async jobs</EmptyTitle>
                <EmptyDescription>Queued jobs will appear here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            asyncJobs.slice(0, 12).map((job) => (
              <div key={job.id} className="rounded-xl border px-4 py-3 transition-colors hover:bg-accent/50">
                <p className="text-sm font-medium text-foreground">{job.type} · {job.status}</p>
                <p className="text-xs text-muted-foreground">
                  Attempts: {job.attempts}/{job.maxAttempts} · Next: {new Date(job.nextRunAt).toLocaleString()}
                </p>
                {job.lastError ? <p className="mt-1 text-xs text-destructive">{job.lastError}</p> : null}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
