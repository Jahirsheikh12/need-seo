import { beforeEach, describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { enforceRouteRateLimit } from "../../lib/rate-limit";
import {
  countRequest,
  deleteExpired,
  getIdempotencyRecord,
  getOrCreateUser,
  getScan,
  listRecentOpsEvents,
  listRecentRateLimitEvents,
  saveIdempotencyRecord,
  saveOpsEvent,
  saveScan,
} from "../../lib/store";
import { auditReport, resetDb } from "./db";

function hit(ip: string, policy = { limit: 5, windowMs: 60_000, cooldownMs: 120_000 }) {
  const request = new NextRequest("http://localhost/", { headers: { "cf-connecting-ip": ip } });
  return enforceRouteRateLimit({ request, route: "/test", policy });
}

describe("rate limit contracts", () => {
  beforeEach(resetDb);

  it("lets exactly the limit through when requests arrive together, per caller", async () => {
    const gates = await Promise.all(Array.from({ length: 12 }, () => hit("203.0.113.1")));
    expect(gates.filter((gate) => gate.ok)).toHaveLength(5);
    expect((await hit("203.0.113.2")).ok).toBe(true);

    // The cooldown applies from the first refusal, and only that one is logged
    const refused = await hit("203.0.113.1");
    expect(Number(refused.headers["Retry-After"])).toBeGreaterThan(100);
    expect(await listRecentRateLimitEvents()).toHaveLength(1);
  });

  it("starts again when the cooldown ends", async () => {
    const policy = { limit: 1, windowMs: 20, cooldownMs: 20 };
    await countRequest("key", policy);
    expect((await countRequest("key", policy)).count).toBe(2);
    await Bun.sleep(40);
    expect((await countRequest("key", policy)).count).toBe(1);
  });

  it("deletes only what has expired", async () => {
    const timestamp = Date.now();
    const record = { route: "/r", userId: "user-1", payloadHash: "h", statusCode: 200, responseJson: "{}", createdAt: 0 };
    await saveIdempotencyRecord({ ...record, key: "current", expiresAt: timestamp + 60_000 });
    const event = { route: "/r", event: "e", level: "info" as const };
    await saveOpsEvent({ ...event, id: "old", createdAt: timestamp - 31 * 24 * 60 * 60_000 });
    await saveOpsEvent({ ...event, id: "recent", createdAt: timestamp });
    await getOrCreateUser("user-1");
    await saveScan(auditReport("scan-1", "user-1", 0));

    await deleteExpired();
    expect((await listRecentOpsEvents()).map((row) => row.id)).toEqual(["recent"]);
    expect(await getIdempotencyRecord("/r", "current", "user-1")).toBeDefined();
    expect(await getScan("scan-1")).toBeDefined();
  });
});
