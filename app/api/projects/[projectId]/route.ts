import { NextRequest, NextResponse } from "next/server";
import { PLAN_LIMITS } from "@/lib/plans";
import { refuse, requireProject } from "@/lib/signed-in-route";
import { deleteProject, getOrCreateUser, updateProject } from "@/lib/store";

type Params = { params: Promise<{ projectId: string }> };
const ROUTE = "/api/projects/[projectId]";

export async function PATCH(request: NextRequest, { params }: Params) {
  const project = await requireProject(request, ROUTE, (await params).projectId);
  if (project instanceof NextResponse) return project;

  const body = (await request.json().catch(() => ({}))) as { weekly?: unknown };
  if (typeof body.weekly !== "boolean") return refuse("weekly must be true or false.", 400);
  if (body.weekly && !PLAN_LIMITS[(await getOrCreateUser(project.userId)).plan].paidExtras) return refuse("Weekly checks need a paid plan.", 403);

  await updateProject(project.id, { weekly: body.weekly });
  return NextResponse.json({ weekly: body.weekly });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const project = await requireProject(request, ROUTE, (await params).projectId);
  if (project instanceof NextResponse) return project;
  await deleteProject(project.id);
  return NextResponse.json({ deleted: true });
}
