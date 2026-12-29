import { beforeEach, describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { GET as getExportRoute } from "../../app/api/exports/[exportId]/route";
import { GET as getShareRoute } from "../../app/api/reports/share/[token]/route";
import { signVisitorId } from "../../lib/session";
import { getOrCreateUser, saveExport, saveScan, saveShareToken } from "../../lib/store";
import { auditReport, resetDb } from "./db";

async function createScan(scanId: string, userId: string) {
  await getOrCreateUser(userId);
  await saveScan(auditReport(scanId, userId));
}

describe("report links contract", () => {
  beforeEach(resetDb);

  it("returns 410 when export artifact is expired", async () => {
    const exportId = "export-expired";
    await createScan("scan-1", "user-1");
    await saveExport({
      id: exportId,
      userId: "user-1",
      scanId: "scan-1",
      format: "json",
      body: JSON.stringify({ ok: true }),
      createdAt: Date.now() - 5_000,
      expiresAt: Date.now() - 1_000,
    });

    const request = new NextRequest(`http://localhost/api/exports/${exportId}`, {
      headers: { cookie: `seo_uid=${signVisitorId("user-1")}` },
    });
    const response = await getExportRoute(request, { params: Promise.resolve({ exportId }) });

    expect(response.status).toBe(410);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toBe("Export link expired");
  });

  it("returns 403 when export belongs to another user", async () => {
    const exportId = "export-foreign";
    await createScan("scan-2", "owner-user");
    await saveExport({
      id: exportId,
      userId: "owner-user",
      scanId: "scan-2",
      format: "json",
      body: JSON.stringify({ ok: true }),
      createdAt: Date.now() - 5_000,
      expiresAt: Date.now() + 60_000,
    });

    const request = new NextRequest(`http://localhost/api/exports/${exportId}`, {
      headers: { cookie: `seo_uid=${signVisitorId("other-user")}` },
    });
    const response = await getExportRoute(request, { params: Promise.resolve({ exportId }) });

    expect(response.status).toBe(403);
  });

  it("returns 404 for invalid or expired share tokens", async () => {
    await createScan("scan-3", "user-1");
    const share = await saveShareToken("scan-3", "user-1", -1);
    const request = new NextRequest(`http://localhost/api/reports/share/${share.token}`);
    const response = await getShareRoute(request, { params: Promise.resolve({ token: share.token }) });

    expect(response.status).toBe(404);
    const payload = (await response.json()) as { error?: string };
    expect(payload.error).toBe("Invalid or expired token");
  });
});
