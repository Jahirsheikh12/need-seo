import { NextRequest, NextResponse } from "next/server";
import { getExport } from "@/lib/store";
import { getSignedDownloadUrl } from "@/lib/storage/r2";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ exportId: string }> }) {
  const { exportId } = await params;
  const artifact = await getExport(exportId);
  if (!artifact) {
    return NextResponse.json({ error: "Export not found" }, { status: 404 });
  }

  if (artifact.expiresAt < Date.now()) {
    return NextResponse.json({ error: "Export link expired" }, { status: 410 });
  }

  if (artifact.r2Key) {
    const signedUrl = await getSignedDownloadUrl(artifact.r2Key);
    if (signedUrl) {
      return NextResponse.redirect(signedUrl);
    }
  }

  if (!artifact.body) {
    return NextResponse.json({ error: "Export body unavailable" }, { status: 500 });
  }

  return new NextResponse(artifact.body, {
    status: 200,
    headers: {
      "content-type": artifact.format === "json" ? "application/json" : "text/markdown",
      "content-disposition": `attachment; filename=seo-report-${artifact.scanId}.${artifact.format}`,
    },
  });
}
