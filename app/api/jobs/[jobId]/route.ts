import { NextRequest, NextResponse } from "next/server";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getAsyncJob } from "@/lib/store";

export async function GET(request: NextRequest, { params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  const identity = await resolveRequestIdentity(request);
  const job = await getAsyncJob(jobId);

  if (!job) {
    const notFound = NextResponse.json({ error: "Job not found" }, { status: 404 });
    setAnonymousIdentityCookie(notFound, identity);
    return notFound;
  }

  if (job.userId !== identity.userId) {
    const forbidden = NextResponse.json({ error: "Forbidden" }, { status: 403 });
    setAnonymousIdentityCookie(forbidden, identity);
    return forbidden;
  }

  const response = NextResponse.json({
    job: {
      id: job.id,
      type: job.type,
      status: job.status,
      attempts: job.attempts,
      maxAttempts: job.maxAttempts,
      nextRunAt: job.nextRunAt,
      lastError: job.lastError,
      createdAt: job.createdAt,
      updatedAt: job.updatedAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      output: job.outputJson ? JSON.parse(job.outputJson) : undefined,
    },
  });
  setAnonymousIdentityCookie(response, identity);
  return response;
}
