import { NextRequest, NextResponse } from "next/server";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { createReportExport } from "@/lib/exporter";
import { getScan, getOrCreateUser } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string; format?: "md" | "json" | "pdf" };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  await getOrCreateUser(userId);

  const scan = await getScan(body.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  if (scan.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const artifact = await createReportExport(scan, body.format ?? "md");
  const response = NextResponse.json({ exportId: artifact.id, downloadUrl: `/api/exports/${artifact.id}` });
  setAnonymousIdentityCookie(response, identity);

  return response;
}
