import { NextRequest, NextResponse } from "next/server";
import { enqueueSiteAudit } from "@/lib/async-jobs";
import { refuse, requireProject } from "@/lib/signed-in-route";
import { getAsyncJob, reserveUsage } from "@/lib/store";

/** Starts a site audit now. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ projectId: string }> }) {
  const project = await requireProject(request, "/api/projects/[projectId]/audit", (await params).projectId, 10);
  if (project instanceof NextResponse) return project;

  const job = project.jobId ? await getAsyncJob(project.jobId) : undefined;
  if (job && ["QUEUED", "RUNNING", "RETRY"].includes(job.status)) return refuse("An audit is already running.", 409);

  const reservation = await reserveUsage(project.userId, "site");
  if (!reservation.ok) return refuse(`${reservation.reason}.`, 429);
  try {
    await enqueueSiteAudit(project);
  } catch (error) {
    await reservation.refund();
    throw error;
  }
  return NextResponse.json({ started: true }, { status: 202 });
}
