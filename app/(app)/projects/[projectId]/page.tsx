import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuditButton } from "@/components/seo/audit-button";
import { Changes } from "@/components/seo/changes";
import { AiAnswersForm, ConnectSearchConsole, DeleteProject, PagesCsv, ProjectControls } from "@/components/seo/project-forms";
import { ScoreGauge, scoreTone } from "@/components/seo/score";
import { ScoreHistory } from "@/components/seo/score-history";
import { googleSignIn } from "@/lib/auth";
import { requireAuthSession } from "@/lib/auth-session";
import type { SiteReport } from "@/lib/contracts";
import { PLAN_LIMITS } from "@/lib/plans";
import { searchData, type SearchRow } from "@/lib/search-console";
import { compareSites } from "@/lib/seo/site";
import { getAsyncJob, getProject, listSiteAudits, listSiteHistory } from "@/lib/store";
import { signedInUserContext } from "@/lib/user-context";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Project" };

type Props = { params: Promise<{ projectId: string }>; searchParams: Promise<{ search?: string }> };

const path = (url: string) => {
  const { pathname, search } = new URL(url);
  try {
    return decodeURI(pathname + search);
  } catch {
    return pathname + search; // not valid UTF-8
  }
};
const Address = ({ url }: { url: string }) => <a href={url} target="_blank" rel="noreferrer" className="break-all underline-offset-4 hover:underline">{path(url)}</a>;

function Problem({ title, why, count, children }: { title: string; why: string; count: number; children: React.ReactNode }) {
  if (!count) return null;
  return (
    <details className="group border-t first:border-t-0">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-4 px-4 py-3.5 transition-colors hover:bg-foreground/4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span className="flex-1"><span className="block font-medium">{title}</span><span className="mt-0.5 block text-[15px] text-muted-foreground">{why}</span></span>
        <span className="font-display text-2xl tabular-nums">{count}</span>
      </summary>
      <ul className="space-y-4 px-4 pb-6 sm:px-6">{children}</ul>
    </details>
  );
}

function SiteProblems({ report }: { report: SiteReport }) {
  const { broken, duplicateTitles, duplicateDescriptions, orphans, hiddenInSitemap } = report;
  const missing = [["title", "Pages without a title"], ["description", "Pages without a description"]] as const;
  const total = broken.length + duplicateTitles.length + duplicateDescriptions.length + orphans.length + hiddenInSitemap.length
    + report.pages.filter((page) => !page.title || !page.description).length;
  if (!total) return <p className="mt-2 text-good">No site-wide problems on the pages we read.</p>;
  const repeats = (groups: SiteReport["duplicateTitles"]) => groups.map(({ text, urls }) => (
    <li key={text}><p className="font-medium break-words">{text}</p><ul className="mt-1 space-y-1 text-muted-foreground">{urls.map((url) => <li key={url}><Address url={url} /></li>)}</ul></li>
  ));
  return (
    <div className="mt-4 overflow-hidden rounded-2xl border bg-card">
      <Problem title="Links that don't work" why="Visitors and search engines hit a dead end." count={broken.length}>
        {broken.map(({ url, status, from }) => (
          <li key={url}>
            <p className="font-medium"><Address url={url} /> <span className="font-normal text-bad">{status ? `answers ${status}` : "doesn't answer"}</span></p>
            <ul className="mt-1 space-y-1 text-muted-foreground">{from.length ? from.map((page) => <li key={page}>Linked from <Address url={page} /></li>) : <li>Listed in the sitemap</li>}</ul>
          </li>
        ))}
      </Problem>
      <Problem title="Repeated titles" why="Google can't tell these pages apart." count={duplicateTitles.length}>{repeats(duplicateTitles)}</Problem>
      <Problem title="Repeated descriptions" why="Each page needs its own reason to click." count={duplicateDescriptions.length}>{repeats(duplicateDescriptions)}</Problem>
      {missing.map(([field, title]) => {
        const pages = report.pages.filter((page) => !page[field]);
        return <Problem key={field} title={title} why="Search engines have to make one up." count={pages.length}>{pages.map(({ url }) => <li key={url}><Address url={url} /></li>)}</Problem>;
      })}
      <Problem title="Pages nothing links to" why="They are in the sitemap, but visitors can't reach them." count={orphans.length}>{orphans.map((url) => <li key={url}><Address url={url} /></li>)}</Problem>
      <Problem title="Hidden pages in the sitemap" why="The sitemap says list them, and the pages say don't." count={hiddenInSitemap.length}>{hiddenInSitemap.map((url) => <li key={url}><Address url={url} /></li>)}</Problem>
    </div>
  );
}

function SearchRows({ title, note, rows }: { title: string; note: string; rows: SearchRow[] }) {
  if (!rows.length) return null;
  return (
    <div className="overflow-x-auto rounded-2xl border bg-card p-5 sm:p-6">
      <h3 className="text-lg">{title}</h3>
      <p className="text-[15px] text-muted-foreground">{note}</p>
      <table className="mt-3 w-full text-left text-[15px]">
        <thead className="text-muted-foreground"><tr>{["Search", "Position", "Seen", "Clicks"].map((head, i) => <th key={head} scope="col" className={cn("py-2 font-normal", i && "pl-4 text-right")}>{head}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ query, page, position, impressions, clicks }) => (
            <tr key={`${query} ${page}`} className="border-t align-top">
              <td className="py-2.5"><span className="block">{query}</span><span className="block text-sm text-muted-foreground"><Address url={page} /></span></td>
              {[position.toFixed(1), impressions.toLocaleString("en-US"), clicks.toLocaleString("en-US")].map((value, i) => <td key={i} className="py-2.5 pl-4 text-right tabular-nums">{value}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function GoogleSearch({ userId, url }: { userId: string; url: string }) {
  const data = await searchData(userId, url);
  if (data.state === "not-connected") {
    return <><p className="mt-2 mb-5 max-w-2xl text-muted-foreground">See which searches bring people here, and which pages are close to page one. We only ask to read.</p><ConnectSearchConsole /></>;
  }
  if (data.state === "no-property") {
    return <><p className="mt-2 mb-5 max-w-2xl">The Google account you connected can&apos;t see {new URL(url).host}. Add the site in Search Console, or connect the account that has it.</p><ConnectSearchConsole label="Connect another account" /></>;
  }
  if (data.state === "error") return <><p role="alert" className="mt-2 mb-5">{data.message}</p><ConnectSearchConsole label="Connect again" /></>;
  if (!data.totals) return <p className="mt-2 text-muted-foreground">Google has no searches for this site between {data.from} and {data.to}.</p>;
  const { clicks, impressions, ctr, position } = data.totals;
  return (
    <div className="mt-4 space-y-4">
      <dl className="grid grid-cols-2 gap-6 rounded-2xl border bg-card p-5 sm:grid-cols-4 sm:p-7">
        {[["Clicks", clicks.toLocaleString("en-US")], ["Times seen", impressions.toLocaleString("en-US")], ["Clicked when seen", `${(ctr * 100).toFixed(1)}%`], ["Average position", position.toFixed(1)]].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-display text-3xl tracking-tight tabular-nums">{value}</dd></div>
        ))}
      </dl>
      <SearchRows title="Close to page one" note="Positions 6 to 15. A better title or more detail here can pay off soonest." rows={data.close} />
      <SearchRows title="Top searches" note={`From ${data.from} to ${data.to}`} rows={data.top} />
    </div>
  );
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const [{ projectId }, { search }] = await Promise.all([params, searchParams]);
  const session = await requireAuthSession(`/projects/${projectId}`);
  const project = await getProject(projectId);
  if (project?.userId !== session.userId) notFound();

  const [{ user }, [latest, before], history, job] = await Promise.all([
    signedInUserContext(session.userId),
    listSiteAudits(projectId, 2),
    listSiteHistory(projectId),
    project.jobId ? getAsyncJob(project.jobId) : undefined,
  ]);
  const running = Boolean(job && ["QUEUED", "RUNNING", "RETRY"].includes(job.status));
  const limits = PLAN_LIMITS[user.plan];
  const site = new URL(project.url).host;
  const { aiAnswers } = project;

  return (
    <div className="space-y-12">
      <header className="flex flex-col gap-x-8 gap-y-6 sm:flex-row sm:items-center">
        {latest ? <ScoreGauge score={latest.score} className="size-32 shrink-0" /> : null}
        <div className="min-w-0 flex-1">
          <h1 className="text-4xl break-words sm:text-5xl">{site}</h1>
          <p className="mt-3 mb-5 text-muted-foreground">
            {latest
              ? `Average of ${latest.report.pages.length} ${latest.report.pages.length === 1 ? "page" : "pages"}, checked ${new Date(latest.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.`
              : running ? "The first audit is running. It can take a few minutes." : "No audit yet."}
            {latest?.report.unread ? ` ${latest.report.unread.toLocaleString("en-US")} more ${latest.report.unread === 1 ? "page wasn't" : "pages weren't"} read. Your plan reads up to ${limits.siteMaxPages}.` : ""}
          </p>
          <ProjectControls projectId={projectId} running={running} weekly={project.weekly} canCheckWeekly={limits.paidExtras} />
          {job?.status === "FAILED" ? <p role="alert" className="mt-4 rounded-lg bg-bad/8 px-4 py-3 text-bad">The last audit failed: {job.lastError}</p> : null}
        </div>
      </header>

      {history.length > 1 ? <section aria-labelledby="history"><h2 id="history" className="mb-4 text-2xl">Score over time</h2><ScoreHistory points={history} /></section> : null}
      {latest && before ? <Changes changes={compareSites(before, latest)} since={before.completedAt} /> : null}

      {latest ? (
        <>
          <section aria-labelledby="problems"><h2 id="problems" className="text-2xl">Across the site</h2><SiteProblems report={latest.report} /></section>
          <section aria-labelledby="pages">
            <div className="flex items-center justify-between gap-4"><h2 id="pages" className="text-2xl">Pages, lowest score first</h2><PagesCsv pages={latest.report.pages} site={site} /></div>
            <ul className="mt-4 max-h-[36rem] divide-y overflow-y-auto rounded-2xl border bg-card">
              {latest.report.pages.map((page) => (
                <li key={page.url} className="flex items-center gap-4 px-4 py-3 sm:px-6">
                  <span className={cn("w-10 shrink-0 font-display text-2xl tabular-nums", scoreTone(page.score ?? 0))}>{page.score}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{page.title || "No title"}</span>
                    <span className="block truncate text-[15px] text-muted-foreground"><Address url={page.url} />{page.noindex ? ", hidden from search" : ""}</span>
                  </span>
                  <AuditButton url={page.url} label="Full audit" small />
                </li>
              ))}
            </ul>
          </section>
        </>
      ) : null}

      {googleSignIn ? (
        <section aria-labelledby="google">
          <h2 id="google" className="text-2xl">Google searches</h2>
          {search === "refused" ? <p role="alert" className="mt-2 text-bad">Google didn&apos;t connect. That account may already belong to another My SEO user.</p> : null}
          <Suspense fallback={<p className="mt-2 text-muted-foreground">Asking Google.</p>}><GoogleSearch userId={session.userId} url={project.url} /></Suspense>
        </section>
      ) : null}

      <section aria-labelledby="ai">
        <h2 id="ai" className="text-2xl">Does AI mention you?</h2>
        <p className="mt-2 mb-4 max-w-2xl text-muted-foreground">We ask an AI model that can search the web, then look for your brand and your site in its answers. Answers vary, so check now and then.</p>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <AiAnswersForm projectId={projectId} brand={aiAnswers?.brand ?? ""} questions={aiAnswers?.answers.map(({ question }) => question) ?? []} />
          {aiAnswers ? (
            <div className="space-y-4 rounded-2xl border bg-card p-5 sm:p-7">
              {aiAnswers.answers.map(({ question, answer, mentioned, cited, sources }) => (
                <details key={question} className="border-b pb-4">
                  <summary className="cursor-pointer">
                    <span className="font-medium">{question}</span>
                    <span className={cn("mt-1 block text-[15px]", mentioned || cited ? "text-good" : "text-bad")}>
                      {mentioned && cited ? "Names you and links to your site" : mentioned ? "Names you, without a link" : cited ? "Links to your site, without naming you" : "Doesn't mention you"}
                    </span>
                  </summary>
                  <p className="mt-3 max-h-60 overflow-y-auto text-[15px] break-words whitespace-pre-wrap">{answer}</p>
                  {sources.length ? <p className="mt-3 text-sm break-words text-muted-foreground">Sources: {[...new Set(sources.map((url) => new URL(url).hostname))].join(", ")}</p> : null}
                </details>
              ))}
              <p className="text-sm text-muted-foreground">Asked {aiAnswers.model} on {new Date(aiAnswers.checkedAt).toLocaleDateString("en-GB", { day: "numeric", month: "long" })}.</p>
            </div>
          ) : null}
        </div>
      </section>

      <DeleteProject projectId={projectId} site={site} />
    </div>
  );
}
