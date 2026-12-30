import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest } from "@/lib/auth-session";
import type { Project } from "@/lib/contracts";
import { createRateLimitExceededResponse, enforceRouteRateLimit } from "@/lib/rate-limit";
import { getProject } from "@/lib/store";

export const refuse = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The signed-in user's id, or the response to send instead. */
export async function requireUser(request: NextRequest, route: string, limit = 30): Promise<string | NextResponse> {
  const session = await getAuthSessionFromRequest(request);
  if (!session) return refuse("Sign in first.", 401);
  const gate = await enforceRouteRateLimit({ request, route, policy: { limit, windowMs: 60_000 }, userId: session.userId });
  return gate.ok ? session.userId : createRateLimitExceededResponse(route, gate.headers);
}

/** The project, when it belongs to the signed-in user. Someone else's looks the same as a missing one. */
export async function requireProject(request: NextRequest, route: string, projectId: string, limit?: number): Promise<Project | NextResponse> {
  const userId = await requireUser(request, route, limit);
  if (userId instanceof NextResponse) return userId;
  const project = await getProject(projectId);
  return project?.userId === userId ? project : refuse("Project not found.", 404);
}
