import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ToolArt } from "@/components/seo/art";
import { AddProject } from "@/components/seo/project-forms";
import { ScoreGauge } from "@/components/seo/score";
import { requireAuthSession } from "@/lib/auth-session";
import { PLAN_LIMITS } from "@/lib/plans";
import { listProjects } from "@/lib/store";
import { signedInUserContext } from "@/lib/user-context";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const session = await requireAuthSession("/projects");
  const [{ user }, projects] = await Promise.all([signedInUserContext(session.userId), listProjects(session.userId)]);
  const limits = PLAN_LIMITS[user.plan];
  const full = projects.length >= limits.projects;

  return (
    <div className="space-y-10">
      <header>
        <h1 className="text-4xl sm:text-5xl">Projects</h1>
        <p className="mt-4 max-w-2xl text-lg">Add a site to audit all of its pages together. Your plan reads up to {limits.siteMaxPages} pages of each site.</p>
      </header>
      {full ? (
        <p>Your plan covers {limits.projects} {limits.projects === 1 ? "project" : "projects"}. {user.plan === "AI" ? null : <Link href="/pricing" className="text-primary underline underline-offset-4">See plans</Link>}</p>
      ) : <AddProject />}

      {projects.length ? (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {projects.map(({ id, url, weekly, latest }) => (
            <li key={id}>
              <Link href={`/projects/${id}`} className="group flex items-center gap-4 px-4 py-3.5 transition-colors hover:bg-foreground/4 sm:px-6">
                {latest ? <ScoreGauge score={latest.score} className="size-14 shrink-0 text-[0.45rem]" /> : <span aria-hidden className="size-14 shrink-0 rounded-full border-4 border-foreground/10" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{new URL(url).host}</span>
                  <span className="mt-0.5 block text-[15px] text-muted-foreground">
                    {latest ? `Checked ${new Date(latest.completedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` : "No audit yet"}{weekly && limits.paidExtras ? ", every week" : ""}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-[3px]" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center gap-6 rounded-2xl border bg-card p-8 text-center sm:flex-row sm:text-left">
          <ToolArt slug="sitemap-generator" className="h-24 shrink-0" />
          <div>
            <p className="text-lg font-medium">No projects yet</p>
            <p className="mt-1 text-muted-foreground">A project finds broken links, repeated titles and pages nothing links to.</p>
          </div>
        </div>
      )}
    </div>
  );
}
