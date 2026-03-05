import { NextRequest, NextResponse } from "next/server";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getExport } from "@/lib/store";
import { getSignedDownloadUrl } from "@/lib/storage/r2";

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

  if (artifact.r2Key) {
    const signedUrl = await getSignedDownloadUrl(artifact.r2Key);
    if (signedUrl) {
      const redirect = NextResponse.redirect(signedUrl);
      setAnonymousIdentityCookie(redirect, identity);
      return redirect;
    }
  }

  if (!artifact.body) {
    const unavailable = NextResponse.json({ error: "Export body unavailable" }, { status: 500 });
    setAnonymousIdentityCookie(unavailable, identity);
    return unavailable;
  }

  const responseBody =
    artifact.format === "pdf"
      ? Uint8Array.from(Buffer.from(artifact.body, "base64"))
      : artifact.body;

  const response = new NextResponse(responseBody, {
    status: 200,
    headers: {
      "content-type":
        artifact.format === "json"
          ? "application/json"
          : artifact.format === "pdf"
            ? "application/pdf"
            : "text/markdown",
      "content-disposition": `attachment; filename=seo-report-${artifact.scanId}.${artifact.format}`,
    },
  });
  setAnonymousIdentityCookie(response, identity);
  return response;
}
