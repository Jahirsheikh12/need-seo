import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { GET as getExportRoute } from "../../app/api/exports/[exportId]/route";
import { GET as getShareRoute } from "../../app/api/reports/share/[token]/route";
import type { FileBucket } from "../../lib/cloudflare";
import { createReportExport } from "../../lib/exporter";
import { signVisitorId } from "../../lib/session";
import { getOrCreateUser, saveExport, saveScan, saveShareToken } from "../../lib/store";
import { auditReport, resetDb } from "./db";

async function createScan(scanId: string, userId: string) {
  await getOrCreateUser(userId);
  await saveScan(auditReport(scanId, userId));
}

const stored = new Map<string, string | Uint8Array>();
const bucket: FileBucket = {
  put: async (key, body) => stored.set(key, body),
  get: async (key) => (stored.has(key) ? { body: new Response(stored.get(key) as BodyInit).body! } : null),
};
const contextKey = Symbol.for("__cloudflare-context__");
const globals = globalThis as unknown as Record<symbol, unknown>;

function download(exportId: string, visitorId: string) {
  const request = new NextRequest(`http://localhost/api/exports/${exportId}`, {
    headers: { cookie: `seo_uid=${signVisitorId(visitorId)}` },
  });
  return getExportRoute(request, { params: Promise.resolve({ exportId }) });
}

describe("report links contract", () => {
  beforeEach(async () => {
    stored.clear();
    globals[contextKey] = { env: { FILES: bucket }, ctx: {} };
    await resetDb();
  });
  afterAll(() => void delete globals[contextKey]);

  it("serves every format from the bucket, to its owner only", async () => {
    await createScan("scan-0", "user-1");
    for (const [format, type, start] of [
      ["json", "application/json", "{"],
      ["md", "text/markdown; charset=utf-8", "# SEO"],
      ["pdf", "application/pdf", "%PDF"],
    ] as const) {
      const { id, r2Key } = await createReportExport(auditReport("scan-0", "user-1"), format);
      const response = await download(id, "user-1");
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(type);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(await response.text()).toStartWith(start);
      expect((await download(id, "user-2")).status).toBe(403);

      stored.delete(r2Key);
      expect((await download(id, "user-1")).status).toBe(410);
    }
  });

  it("returns 410 when export artifact is expired", async () => {
    const exportId = "export-expired";
    await createScan("scan-1", "user-1");
    await saveExport({
      id: exportId,
      userId: "user-1",
      scanId: "scan-1",
      format: "json",
      r2Key: "exports/unused.json",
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
      r2Key: "exports/unused.json",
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
