import { NextRequest, NextResponse } from "next/server";
import { beginIdempotentRequest, commitIdempotentRequest } from "@/lib/idempotency";
import { recordOpsEvent } from "@/lib/observability";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "@/lib/request-identity";
import { getScan, getOrCreateUser, saveShareToken } from "@/lib/store";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { scanId?: string };
  if (!body.scanId) {
    return NextResponse.json({ error: "scanId is required" }, { status: 400 });
  }

  const identity = await resolveRequestIdentity(request);
  const userId = identity.userId;
  const route = "/api/reports/share";

  const idempotency = await beginIdempotentRequest({
    request,
    route,
    userId,
    payload: { scanId: body.scanId },
  });
  if (idempotency.conflictResponse) {
    setAnonymousIdentityCookie(idempotency.conflictResponse, identity);
    return idempotency.conflictResponse;
  }
  if (idempotency.replayResponse) {
    await recordOpsEvent({ route, event: "idempotency_replay", userId, metadata: { operation: "share-report" } });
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

  await recordOpsEvent({ route, event: "share_started", userId, metadata: { scanId: body.scanId } });
  const share = await saveShareToken(scan.scanId, userId);
  const responseBody = { token: share.token, url: `/share/${share.token}` };
  await commitIdempotentRequest({
    route,
    userId,
    key: idempotency.key,
    payloadHash: idempotency.payloadHash,
    statusCode: 200,
    responseBody,
  });

  const response = NextResponse.json(responseBody);
  await recordOpsEvent({ route, event: "share_completed", userId, metadata: { scanId: body.scanId, token: share.token } });
  setAnonymousIdentityCookie(response, identity);
  return response;
}
