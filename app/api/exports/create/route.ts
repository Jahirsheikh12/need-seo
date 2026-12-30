import { NextRequest, NextResponse } from "next/server";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { createReportExport } from "@/lib/exporter";
import { getScan, getOrCreateUser } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string; format?: "md" | "json" };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  if (body.format && body.format !== "md" && body.format !== "json") {
    return NextResponse.json({ error: "Format must be md or json." }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const route = "/api/exports/create";

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload: { scanId: body.scanId, format: body.format ?? "md" },
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "exports-create" } });
    setAnonymousIdentityCookie(idempotency.replayResponse, identity);
    return idempotency.replayResponse;
  }

  await getOrCreateUser(userId);

  const scan = await getScan(body.scanId);
  if (!scan) {
    return NextResponse.json({ error: "Scan not found" }, { status: 404 });
  }

  if (scan.userId !== userId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await recordOpsEvent({
    route,
    event: "export_started",
    userId,
    metadata: { scanId: body.scanId, format: body.format ?? "md" },
  });
  const artifact = await createReportExport(scan, body.format ?? "md");
  const responseBody = { exportId: artifact.id, downloadUrl: `/api/exports/${artifact.id}` };

  await commitIdempotentRequest({
    route,
    userId,
    key: idempotency.key,
    payloadHash: idempotency.payloadHash,
    statusCode: 200,
    responseBody,
  });

  const response = NextResponse.json(responseBody);
  await recordOpsEvent({
    route,
    event: "export_completed",
    userId,
    metadata: { scanId: body.scanId, format: body.format ?? "md", exportId: artifact.id },
  });
  setAnonymousIdentityCookie(response, identity);

  return response;
}
