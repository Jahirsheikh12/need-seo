import { beforeEach, describe, expect, it } from "bun:test";
import { NextRequest } from "next/server";
import { POST as scanRoute } from "../../app/api/scan/route";
import { getDb } from "../../lib/db";
import { usageCounters } from "../../lib/db/schema";
import { getUsage, reserveUsage, updateUserPlan } from "../../lib/store";
import { resetDb } from "./db";

describe("usage contracts", () => {
  beforeEach(resetDb);

  it("never lets parallel requests go over the limit", async () => {
    const results = await Promise.all(Array.from({ length: 12 }, () => reserveUsage("user_free", "scan")));
    const denied = results.filter((result) => !result.ok);

    expect(results.length - denied.length).toBe(3);
    expect(denied[0]).toMatchObject({ reason: "Monthly scan limit reached" });
    expect((await getUsage("user_free")).scansUsedThisMonth).toBe(3);
  });

  it("counts each feature separately", async () => {
    await updateUserPlan("user_pro", "PRO");
    await reserveUsage("user_pro", "bulk");
    const { usage } = await reserveUsage("user_pro", "ai");

    expect(usage).toMatchObject({
      tier: "PRO",
      scansUsedThisMonth: 0,
      bulkRunsUsedThisMonth: 1,
      aiCreditsUsedThisMonth: 1,
    });
  });

  it("gives the use back when the work fails", async () => {
    const first = await reserveUsage("user_refund", "bulk");
    expect((await reserveUsage("user_refund", "bulk")).ok).toBe(false);

    if (first.ok) await first.refund();
    expect((await reserveUsage("user_refund", "bulk")).ok).toBe(true);
  });

  it("doesn't count an audit of a site that can't be reached", async () => {
    const response = await scanRoute(
      new NextRequest("http://localhost/api/scan", { method: "POST", body: JSON.stringify({ url: "http://127.0.0.1" }) }),
    );
    expect(await response.json()).toMatchObject({ status: "FAILED", usage: { scansUsedThisMonth: 0 } });
  });

  it("lifts the limit as soon as the plan changes", async () => {
    await reserveUsage("user_upgrade", "bulk");
    expect((await reserveUsage("user_upgrade", "bulk")).ok).toBe(false);

    await updateUserPlan("user_upgrade", "PRO");
    expect((await reserveUsage("user_upgrade", "bulk")).ok).toBe(true);
  });

  it("starts every month at zero", async () => {
    await getUsage("user_month");
    await (await getDb()).insert(usageCounters).values({ userId: "user_month", periodKey: "2000-01", scans: 99 });

    expect((await getUsage("user_month")).scansUsedThisMonth).toBe(0);
    expect((await reserveUsage("user_month", "scan")).ok).toBe(true);
  });
});
