import { NextRequest, NextResponse } from "next/server";
import { files } from "@/lib/files";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getExport } from "@/lib/store";

const CONTENT_TYPE = { json: "application/json", pdf: "application/pdf", md: "text/markdown; charset=utf-8" };

export async function GET(request: NextRequest, { params }: { params: Promise<{ exportId: string }> }) {
  const { exportId } = await params;
  const identity = await resolveRequestIdentity(request);

  const artifact = await getExport(exportId);
  if (!artifact) {
    const notFound = NextResponse.json({ error: "Export not found" }, { status: 404 });
    setAnonymousIdentityCookie(notFound, identity);
    return notFound;
  }

  if (artifact.userId !== identity.userId) {
    const forbidden = NextResponse.json({ error: "Forbidden" }, { status: 403 });
    setAnonymousIdentityCookie(forbidden, identity);
    return forbidden;
  }

  if (artifact.expiresAt < Date.now()) {
    const expired = NextResponse.json({ error: "Export link expired" }, { status: 410 });
    setAnonymousIdentityCookie(expired, identity);
    return expired;
  }

  const file = await files().get(artifact.r2Key);
  if (!file) {
    const missing = NextResponse.json({ error: "This file is gone. Download the report again." }, { status: 410 });
    setAnonymousIdentityCookie(missing, identity);
    return missing;
  }

  const response = new NextResponse(file.body, {
    headers: {
      "content-type": CONTENT_TYPE[artifact.format],
      "content-disposition": `attachment; filename=seo-report-${artifact.scanId}.${artifact.format}`,
      "cache-control": "private, no-store",
    },
  });
  setAnonymousIdentityCookie(response, identity);
  return response;
}
