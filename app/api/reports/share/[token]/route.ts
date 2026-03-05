import { NextRequest, NextResponse } from "next/server";
import { getScan, getShareToken } from "@/lib/store";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const shared = await getShareToken(token);
  if (!shared) {
    return NextResponse.json({ error: "Invalid or expired token" }, { status: 404 });
  }

  const scan = await getScan(shared.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  return NextResponse.json({
    report: {
      scanId: scan.scanId,
      url: scan.normalizedUrl,
      overallScore: scan.overallScore,
      completedAt: scan.completedAt,
      summary: scan.summary,
      categoryScores: scan.categoryScores,
      checks: scan.checks,
    },
  });
}
