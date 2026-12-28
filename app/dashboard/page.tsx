import Link from "next/link";
import { ArrowRight, Zap } from "lucide-react";
import { AiPreferencesForm } from "@/components/seo/ai-preferences-form";
import { ToolArt } from "@/components/seo/art";
import { Reveal } from "@/components/seo/motion";
import { ScoreGauge } from "@/components/seo/score";
import { UsageMeters } from "@/components/seo/usage-meters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { resolveAiProviderConfig } from "@/lib/ai/provider";
import { requireAuthSession } from "@/lib/auth-session";
import { env } from "@/lib/env";
import { currentUserContext } from "@/lib/user-context";
import { listAsyncJobsByUser, listBulkJobsByUser, listCompareJobsByUser, listScansByUser } from "@/lib/store";
import type { ToolSlug } from "@/lib/tools";
import { cn } from "@/lib/utils";

function EmptyState({ art, title, action, children }: { art: ToolSlug; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-6 text-center">
      <ToolArt slug={art} className="h-28" />
      <p className="mt-4 font-semibold">{title}</p>
      <p className="mb-5 mt-1 text-sm text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}

function statusTone(status: string) {
  if (status === "COMPLETED") return "text-good";
  if (status === "FAILED") return "text-bad";
  return "text-warn";
}

function JobRow({ title, status, children }: { title: string; status: string; children: React.ReactNode }) {
  return (
    <li className="flex items-start justify-between gap-4 py-3.5">
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 break-words text-sm text-muted-foreground">{children}</p>
      </div>
      <span className={cn("flex shrink-0 items-center gap-2 pt-0.5 text-sm font-medium", statusTone(status))}>
        <span className={cn("size-2 rounded-full bg-current", status === "RUNNING" && "m-pulse")} />
        {status.charAt(0) + status.slice(1).toLowerCase()}
      </span>
    </li>
  );
}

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
    <div className="space-y-6 pt-10 sm:pt-14">
      <div className="m-rise flex flex-wrap items-end justify-between gap-5 pb-2">
        <div className="min-w-0">
          <h1 className="text-4xl font-bold sm:text-5xl">Dashboard</h1>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="shrink-0 rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">{user.plan}</span>
            <span className="truncate text-sm text-muted-foreground">{session.email ?? session.userId}</span>
          </div>
        </div>
        <Button asChild size="lg">
          <Link href="/"><Zap />New scan</Link>
        </Button>
      </div>

      <UsageMeters usage={usage} plan={user.plan} />

      <Reveal className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent scans</CardTitle>
            <CardDescription>Newest report appears first.</CardDescription>
          </CardHeader>
          <CardContent>
            {scans.length === 0 ? (
              <EmptyState art="serp" title="No scans yet" action={<Button asChild variant="outline"><Link href="/">Run your first audit</Link></Button>}>
                Audit a page and its report shows up here.
              </EmptyState>
            ) : (
              <ul className="-mx-3">
                {scans.slice(0, 25).map((scan) => (
                  <li key={scan.scanId}>
                    <Link
                      href={`/results/${scan.scanId}`}
                      className="group flex items-center gap-4 rounded-2xl px-3 py-3 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <ScoreGauge score={scan.overallScore} className="size-14 shrink-0 text-[0.45rem]" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{scan.normalizedUrl}</span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          {scan.summary.critical} critical, {scan.summary.warnings} warnings, {scan.summary.passed} passed
                        </span>
                      </span>
                      <ArrowRight className="size-5 shrink-0 text-muted-foreground transition-transform duration-300 ease-spring group-hover:translate-x-1" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Bulk Jobs</CardTitle>
            <CardDescription>Most recent bulk scan runs.</CardDescription>
          </CardHeader>
          <CardContent>
            {bulkJobs.length === 0 ? (
              <EmptyState art="bulk" title="No bulk jobs yet" action={<Button asChild variant="outline"><Link href="/bulk">Open bulk scanner</Link></Button>}>
                Scan several pages in one run.
              </EmptyState>
            ) : (
              <ul className="divide-y">
                {bulkJobs.slice(0, 10).map((job) => (
                  <JobRow key={job.id} title={`${job.summary.completed} of ${job.summary.total} completed`} status={job.status}>
                    {job.summary.failed} failed, {job.summary.partial} partial
                  </JobRow>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Compare Jobs</CardTitle>
            <CardDescription>Most recent comparison runs.</CardDescription>
          </CardHeader>
          <CardContent>
            {compareJobs.length === 0 ? (
              <EmptyState art="compare" title="No compare jobs yet" action={<Button asChild variant="outline"><Link href="/compare">Compare pages</Link></Button>}>
                Put your page next to a competitor.
              </EmptyState>
            ) : (
              <ul className="divide-y">
                {compareJobs.slice(0, 10).map((job) => (
                  <JobRow key={job.id} title={`${job.urls.length} URLs compared`} status={job.status}>
                    Winner: {job.winnerScanId ? <Link href={`/results/${job.winnerScanId}`} className="font-medium text-primary underline-offset-4 hover:underline">view report</Link> : "N/A"}
                  </JobRow>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Async Jobs</CardTitle>
            <CardDescription>Background work that is queued, running or retrying.</CardDescription>
          </CardHeader>
          <CardContent>
            {asyncJobs.length === 0 ? (
              <EmptyState art="seo-checklist" title="No async jobs">Queued jobs will appear here.</EmptyState>
            ) : (
              <ul className="divide-y">
                {asyncJobs.slice(0, 12).map((job) => (
                  <JobRow key={job.id} title={job.type} status={job.status}>
                    Attempts: {job.attempts}/{job.maxAttempts}. Next: {new Date(job.nextRunAt).toLocaleString()}
                    {job.lastError ? <span className="mt-1 block text-bad">{job.lastError}</span> : null}
                  </JobRow>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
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
      </Reveal>
    </div>
  );
}
