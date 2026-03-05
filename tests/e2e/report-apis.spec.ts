import { expect, test } from "@playwright/test";

test("creates share token and export artifact for a scan", async ({ request }) => {
  const scanResponse = await request.post("/api/scan", {
    data: { url: "https://example.com" },
    headers: { "Idempotency-Key": `scan-${Date.now()}` },
  });
  expect(scanResponse.ok()).toBeTruthy();
  const scanPayload = (await scanResponse.json()) as { scanId?: string };
  expect(scanPayload.scanId).toBeTruthy();

  const shareResponse = await request.post("/api/reports/share", {
    data: { scanId: scanPayload.scanId },
    headers: { "Idempotency-Key": `share-${Date.now()}` },
  });
  expect(shareResponse.ok()).toBeTruthy();
  const sharePayload = (await shareResponse.json()) as { token?: string; url?: string };
  expect(sharePayload.token).toBeTruthy();
  expect(sharePayload.url).toContain("/share/");

  const publicShareResponse = await request.get(`/api/reports/share/${sharePayload.token}`);
  expect(publicShareResponse.ok()).toBeTruthy();
  const publicSharePayload = (await publicShareResponse.json()) as {
    report?: { scanId?: string; overallScore?: number };
  };
  expect(publicSharePayload.report?.scanId).toBe(scanPayload.scanId);
  expect(typeof publicSharePayload.report?.overallScore).toBe("number");

  const exportResponse = await request.post("/api/exports/create", {
    data: { scanId: scanPayload.scanId, format: "json" },
    headers: { "Idempotency-Key": `export-${Date.now()}` },
  });
  expect(exportResponse.ok()).toBeTruthy();
  const exportPayload = (await exportResponse.json()) as { exportId?: string; downloadUrl?: string };
  expect(exportPayload.exportId).toBeTruthy();
  expect(exportPayload.downloadUrl).toContain("/api/exports/");

  const downloadResponse = await request.get(exportPayload.downloadUrl!);
  expect(downloadResponse.ok()).toBeTruthy();
  expect(downloadResponse.headers()["content-type"]).toContain("application/json");
});
