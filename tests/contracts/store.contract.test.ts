import { beforeEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { createAsyncJob } from "../../lib/async-jobs";
import { getAuth } from "../../lib/auth";
import { getDb } from "../../lib/db";
import { users } from "../../lib/db/schema";
import {
  getAsyncJob,
  getOrCreateUser,
  getScan,
  getShareToken,
  listReadyAsyncJobs,
  listScansByUser,
  saveAsyncJob,
  saveScan,
  saveShareToken,
  updateUserAiPreferences,
} from "../../lib/store";
import { auditReport, resetDb } from "./db";

describe("store contracts", () => {
  beforeEach(resetDb);

  it("creates a user once when requests arrive together", async () => {
    const created = await Promise.all(Array.from({ length: 5 }, () => getOrCreateUser("user-1")));
    expect(new Set(created.map((user) => user.createdAt)).size).toBe(1);
    expect(created[0]).toMatchObject({ id: "user-1", plan: "FREE", aiPreferences: { provider: "system" } });
    expect(created[0]).not.toHaveProperty("email");
  });

  it("clears the AI model when it is removed", async () => {
    await updateUserAiPreferences("user-1", { provider: "openrouter", model: "some/model" });
    const user = await updateUserAiPreferences("user-1", { provider: "openrouter" });
    expect(user.aiPreferences).toEqual({ provider: "openrouter" });
  });

  it("returns a report exactly as saved, control characters included, newest first", async () => {
    await getOrCreateUser("user-1");
    const older = auditReport("scan-1", "user-1", 1_700_000_000_123);
    const newer = { ...auditReport("scan-2", "user-1", 1_700_000_000_456), url: "https://example.com/\u0000" };
    await saveScan(older);
    await saveScan(newer);

    expect(await getScan("scan-2")).toEqual(newer);
    expect((await listScansByUser("user-1")).map((scan) => scan.scanId)).toEqual(["scan-2", "scan-1"]);
  });

  it("clears a job's old error when it runs again, and lists only jobs that are due", async () => {
    await getOrCreateUser("user-1");
    const job = createAsyncJob({ userId: "user-1", type: "SCAN", payload: { url: "https://example.com" } });
    await saveAsyncJob({ ...job, status: "RETRY", lastError: "boom", attempts: 1 });
    await saveAsyncJob({ ...job, id: "later", nextRunAt: job.nextRunAt + 60_000 });
    expect((await listReadyAsyncJobs(job.nextRunAt)).map((ready) => ready.id)).toEqual([job.id]);

    await saveAsyncJob({ ...job, status: "RUNNING", lastError: undefined });
    expect(await getAsyncJob(job.id)).toEqual({ ...job, status: "RUNNING" });
    expect(await listReadyAsyncJobs(job.nextRunAt)).toEqual([]);
  });

  it("deletes a user's data with the user", async () => {
    await getOrCreateUser("user-1");
    await saveScan(auditReport("scan-1", "user-1"));
    const share = await saveShareToken("scan-1", "user-1");
    expect((await getShareToken(share.token))?.scanId).toBe("scan-1");

    await (await getDb()).delete(users).where(eq(users.id, "user-1"));
    expect(await getScan("scan-1")).toBeUndefined();
    expect(await getShareToken(share.token)).toBeUndefined();
  });

  it("signs up, signs in and reads the session back from the database", async () => {
    const auth = await getAuth();
    const credentials = { email: "person@example.com", password: "correct horse battery" };
    const { user } = await auth.api.signUpEmail({ body: { name: "Person", ...credentials } });

    const { headers } = await auth.api.signInEmail({ body: credentials, returnHeaders: true });
    const cookie = headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
    const session = await auth.api.getSession({ headers: new Headers({ cookie }) });
    expect(session?.user.id).toBe(user.id);

    await expect(auth.api.signInEmail({ body: { ...credentials, password: "wrong password" } })).rejects.toThrow();
  });
});
