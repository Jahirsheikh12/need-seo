import { describe, expect, it } from "bun:test";
import type { NextRequest } from "next/server";
import { beginIdempotentRequest, commitIdempotentRequest } from "../../lib/idempotency";

function requestWithKey(key: string): NextRequest {
  return {
    headers: new Headers({
      "idempotency-key": key,
    }),
  } as unknown as NextRequest;
}

describe("idempotency contracts", () => {
  it("replays successful response for same key and payload", async () => {
    const route = `/api/scan/${Date.now()}`;
    const key = `idempo-${Date.now()}`;
    const userId = "user-replay-test";
    const payload = { url: "https://example.com" };

    const begin = await beginIdempotentRequest({
      request: requestWithKey(key),
      route,
      userId,
      payload,
    });
    expect(begin.key).toBe(key);
    expect(begin.replayResponse).toBeUndefined();
    expect(begin.conflictResponse).toBeUndefined();

    await commitIdempotentRequest({
      route,
      userId,
      key: begin.key,
      payloadHash: begin.payloadHash,
      statusCode: 200,
      responseBody: { scanId: "scan_123", status: "COMPLETED" },
    });

    const replay = await beginIdempotentRequest({
      request: requestWithKey(key),
      route,
      userId,
      payload,
    });

    expect(replay.replayResponse).toBeDefined();
    expect(replay.replayResponse?.headers.get("x-idempotency-status")).toBe("replayed");
    const replayJson = (await replay.replayResponse?.json()) as { scanId?: string };
    expect(replayJson.scanId).toBe("scan_123");
  });

  it("returns conflict when payload differs for same key", async () => {
    const route = `/api/compare/${Date.now()}`;
    const key = `idempo-${Date.now()}-conflict`;
    const userId = "user-conflict-test";

    const first = await beginIdempotentRequest({
      request: requestWithKey(key),
      route,
      userId,
      payload: { urls: ["https://example.com"] },
    });

    await commitIdempotentRequest({
      route,
      userId,
      key: first.key,
      payloadHash: first.payloadHash,
      statusCode: 200,
      responseBody: { ok: true },
    });

    const conflict = await beginIdempotentRequest({
      request: requestWithKey(key),
      route,
      userId,
      payload: { urls: ["https://different.com"] },
    });

    expect(conflict.conflictResponse).toBeDefined();
    expect(conflict.conflictResponse?.status).toBe(409);
    expect(conflict.conflictResponse?.headers.get("x-idempotency-status")).toBe("conflict");
  });
});
