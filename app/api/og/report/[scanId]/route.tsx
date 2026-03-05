import { ImageResponse } from "next/og";
import { getScan } from "@/lib/store";

export async function GET(_request: Request, { params }: { params: Promise<{ scanId: string }> }) {
  const { scanId } = await params;
  const report = await getScan(scanId);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            fontSize: 40,
            color: "#0f172a",
            background: "#f8fafc",
            width: "100%",
            height: "100%",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          Report not found
        </div>
      ),
      { width: 1200, height: 630 },
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 56,
          background:
            "linear-gradient(135deg, rgb(15,23,42) 0%, rgb(30,41,59) 55%, rgb(51,65,85) 100%)",
          color: "white",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ fontSize: 28, opacity: 0.9 }}>My SEO Platform</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontSize: 56, fontWeight: 700 }}>{report.overallScore}/100</div>
          <div style={{ fontSize: 32, opacity: 0.95 }}>{report.normalizedUrl}</div>
          <div style={{ fontSize: 24, opacity: 0.8 }}>
            Critical {report.summary.critical} · Warnings {report.summary.warnings} · Passed {report.summary.passed}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    },
  );
}
