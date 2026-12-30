import { NextRequest, NextResponse } from "next/server";
import { enqueueSiteAudit } from "@/lib/async-jobs";
import { refuse, requireUser } from "@/lib/signed-in-route";
import { createProject, reserveUsage } from "@/lib/store";
import { normalizeUrl } from "@/lib/url";

/** Creates a project and starts its first audit. */
export async function POST(request: NextRequest) {
  const userId = await requireUser(request, "/api/projects", 10);
  if (userId instanceof NextResponse) return userId;

  const body = (await request.json().catch(() => ({}))) as { url?: unknown };
  let site: URL;
  try {
    site = new URL(normalizeUrl(String(body.url ?? "")));
  } catch {
    return refuse("Enter a site address, such as yoursite.com.", 400);
  }
  if (!/[^.]\.[^.]/.test(site.hostname)) return refuse("Enter a site address, such as yoursite.com.", 400);

  const created = await createProject(userId, `${site.origin}/`);
  if ("error" in created) return refuse(created.error, 409);

  // Out of audits this month: the project is kept, and its page says so
  const reservation = await reserveUsage(userId, "site");
  if (reservation.ok) {
    try {
      await enqueueSiteAudit(created.project);
    } catch (error) {
      await reservation.refund();
      throw error;
    }
  }
  return NextResponse.json({ projectId: created.project.id }, { status: 201 });
}
