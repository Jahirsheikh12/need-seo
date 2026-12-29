import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { ToolArt } from "@/components/seo/art";
import { ScanForm } from "@/components/seo/scan-form";
import { levelOf, ScoreGauge } from "@/components/seo/score";
import { UsageMeters } from "@/components/seo/usage-meters";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import type { AsyncJobType } from "@/lib/contracts";
import { PLAN_DISPLAY } from "@/lib/plans";
import { listAsyncJobsByUser, listBulkJobsByUser, listCompareJobsByUser, listScansByUser } from "@/lib/store";
import { currentUserContext } from "@/lib/user-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const JOB_NAMES: Record<AsyncJobType, string> = { SCAN: "Audit", BULK_SCAN: "Bulk audit", COMPARE: "Page comparison", AI_SUITE: "AI search score" };

const STATUS: Record<string, [label: string, tone: string]> = {
  QUEUED: ["Waiting", "text-muted-foreground"],
  RUNNING: ["Running", "text-primary"],
  RETRY: ["Trying again", "text-warn"],
  PARTIAL: ["Partly done", "text-warn"],
  COMPLETED: ["Done", "text-good"],
  FAILED: ["Failed", "text-bad"],
};

const bare = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");
const when = (time: number) => new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

type Job = { id: string; title: string; detail: string; status: string; at: number; href?: string };

export default async function DashboardPage() {
  const session = await requireAuthSession("/dashboard");
  const { user, usage } = await currentUserContext({ userId: session.userId });
  const [scans, bulkJobs, compareJobs, asyncJobs] = await Promise.all([
    listScansByUser(user.id),
    listBulkJobsByUser(user.id),
    listCompareJobsByUser(user.id),
    listAsyncJobsByUser(user.id),
  ]);

  // A finished background run is stored under the same id as its bulk or comparison record, so show it once.
  const jobs = new Map<string, Job>();
  for (const job of asyncJobs) {
    jobs.set(job.id, { id: job.id, title: JOB_NAMES[job.type], detail: job.lastError ?? (job.attempts > 1 ? `Attempt ${job.attempts} of ${job.maxAttempts}` : "In the background"), status: job.status, at: job.createdAt });
  }
  for (const job of bulkJobs) {
    jobs.set(job.id, { id: job.id, title: "Bulk audit", detail: `${job.summary.completed} of ${job.summary.total} pages finished`, status: job.status, at: job.createdAt });
  }
  for (const job of compareJobs) {
    jobs.set(job.id, { id: job.id, title: "Page comparison", detail: job.urls.map(bare).join(", "), status: job.status, at: job.createdAt, href: job.winnerScanId && `/results/${job.winnerScanId}` });
  }
  const recentJobs = [...jobs.values()].sort((a, b) => b.at - a.at).slice(0, 15);

  return (
    <div className="space-y-10">
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h1 className="text-4xl sm:text-5xl">Dashboard</h1>
          <p className="text-muted-foreground">{PLAN_DISPLAY[user.plan].name} plan. <Link href="/pricing" className="text-primary underline underline-offset-4">See plans</Link></p>
        </div>
        <ScanForm className="mt-6" />
      </header>

      <section aria-labelledby="usage">
        <h2 id="usage" className="text-2xl">Used this month</h2>
        <div className="mt-4"><UsageMeters usage={usage} plan={user.plan} /></div>
      </section>

      <section aria-labelledby="audits">
        <h2 id="audits" className="text-2xl">Your audits</h2>
        {scans.length === 0 ? (
          <div className="mt-4 flex flex-col items-center gap-6 rounded-2xl border bg-card p-8 text-center sm:flex-row sm:text-left">
            <ToolArt slug="serp" className="h-24 shrink-0" />
            <div>
              <p className="text-lg font-medium">No audits yet</p>
              <p className="mt-1 text-muted-foreground">Enter a page address above. The report is saved here.</p>
            </div>
          </div>
        ) : (
          <ul className="mt-4 divide-y overflow-hidden rounded-2xl border bg-card">
            {scans.slice(0, 25).map((scan) => {
              const fixes = scan.checks.filter((check) => levelOf(check) !== "passed").length;
              return (
                <li key={scan.scanId}>
                  <Link href={`/results/${scan.scanId}`} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-foreground/4 sm:px-6">
                    {scan.status === "FAILED"
                      ? <span className="grid size-14 shrink-0 place-items-center rounded-full bg-bad/8 text-bad"><TriangleAlert aria-hidden className="size-5" /></span>
                      : <ScoreGauge score={scan.overallScore} className="size-14 shrink-0 text-[0.45rem]" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{bare(scan.normalizedUrl)}</span>
                      <span className="mt-0.5 block text-[15px] text-muted-foreground">
                        {scan.status === "FAILED" ? "Couldn't open this page" : `${fixes} ${fixes === 1 ? "thing" : "things"} to fix, ${scan.summary.critical} critical`}
                      </span>
                    </span>
                    <span className="hidden shrink-0 text-[15px] text-muted-foreground sm:block">{when(scan.completedAt)}</span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-[3px]" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="jobs">
        <h2 id="jobs" className="text-2xl">Bulk runs and background jobs</h2>
        {recentJobs.length === 0 ? (
          <div className="mt-4 flex flex-col items-start gap-4 rounded-2xl border bg-card p-6 sm:flex-row sm:items-center sm:justify-between">
            <p>Audit several pages at once, or score two against each other.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><Link href="/bulk">Bulk audit</Link></Button>
              <Button asChild variant="outline"><Link href="/compare">Compare pages</Link></Button>
            </div>
          </div>
        ) : (
          <ul className="mt-4 divide-y rounded-2xl border bg-card">
            {recentJobs.map(({ id, title, detail, status, at, href }) => {
              const [label, tone] = STATUS[status] ?? [status, "text-muted-foreground"];
              return (
                <li key={id} className="flex items-start justify-between gap-4 px-4 py-4 sm:px-6">
                  <div className="min-w-0">
                    <p className="font-medium">{title}</p>
                    <p className="mt-0.5 text-[15px] break-words text-muted-foreground">{detail}</p>
                    {href ? <Link href={href} className="inline-flex min-h-11 items-center text-[15px] text-primary underline underline-offset-4">Open the best page&apos;s report</Link> : null}
                  </div>
                  <div className="shrink-0 text-right text-[15px]">
                    <p className={cn("font-medium", tone)}>{label}</p>
                    <p className="mt-0.5 text-muted-foreground">{when(at)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
