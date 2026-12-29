import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { createAuth } from "../../lib/auth";
import { getDb } from "../../lib/db";
import { authUser } from "../../lib/db/schema";
import { env } from "../../lib/env";
import { signVisitorId } from "../../lib/session";
import { getOrCreateUser, getScan, listScansByUser, saveScan } from "../../lib/store";
import { auditReport, resetDb } from "./db";

const originalFetch = globalThis.fetch;
const original = { resendApiKey: env.resendApiKey, emailFrom: env.emailFrom };
const person = { name: "Person", email: "person@example.com", password: "correct horse battery" };

let emails: Array<{ to: string[]; subject: string; text: string }> = [];
let auth: ReturnType<typeof createAuth>;

function call(path: string, body?: object, cookie = "") {
  return auth.handler(
    new Request(path.startsWith("http") ? path : `${env.appUrl}/api/auth${path}`, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", origin: env.appUrl, cookie },
      body: body && JSON.stringify(body),
    }),
  );
}

const linkIn = (text: string) => text.match(/https?:\/\/\S+/)![0];
const cookiesOf = (response: Response) => response.headers.getSetCookie();
const signedIn = (response: Response) => cookiesOf(response).some((cookie) => /session_token=[^;]/.test(cookie));

describe("sign-in contracts", () => {
  beforeAll(async () => {
    Object.assign(env, { resendApiKey: "re_test", emailFrom: "My SEO <hello@example.com>" });
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      expect(url).toBe("https://api.resend.com/emails");
      emails.push(JSON.parse(String(init.body)));
      return Response.json({ id: "email" });
    }) as unknown as typeof fetch;
    auth = createAuth(await getDb());
  });
  beforeEach(resetDb);
  afterEach(() => void (emails = []));
  afterAll(() => {
    globalThis.fetch = originalFetch;
    Object.assign(env, original);
  });

  it("lets a new account in only through the emailed link, and brings the visitor's audits along", async () => {
    await getOrCreateUser("visitor");
    await saveScan(auditReport("scan-1", "visitor"));
    const visitorCookie = `seo_uid=${signVisitorId("visitor")}`;

    const signUp = await call("/sign-up/email", person, visitorCookie);
    expect(signUp.status).toBe(200);
    expect(signedIn(signUp)).toBe(false);
    const blocked = await call("/sign-in/email", person, visitorCookie);
    expect(blocked.status).toBe(403);
    expect((await getScan("scan-1"))?.userId).toBe("visitor");

    expect(emails.map((email) => email.to)).toEqual([[person.email], [person.email]]);
    const confirmed = await call(linkIn(emails[0].text), undefined, visitorCookie);
    expect(signedIn(confirmed)).toBe(true);
    expect(cookiesOf(confirmed).some((cookie) => /^seo_uid=;.*Max-Age=0/i.test(cookie))).toBe(true);

    const [user] = await (await getDb()).select().from(authUser).where(eq(authUser.email, person.email));
    expect(user.emailVerified).toBe(true);
    expect((await listScansByUser(user.id)).map((scan) => [scan.scanId, scan.userId])).toEqual([["scan-1", user.id]]);
    expect(await listScansByUser("visitor")).toEqual([]);
  });

  it("takes nothing from a forged visitor cookie", async () => {
    await getOrCreateUser("victim");
    await saveScan(auditReport("scan-1", "victim"));
    await call("/sign-up/email", person);
    expect(signedIn(await call(linkIn(emails[0].text), undefined, "seo_uid=victim"))).toBe(true);
    expect((await getScan("scan-1"))?.userId).toBe("victim");
  });

  it("answers the same for a taken address, and tells its owner", async () => {
    await call("/sign-up/email", person);
    await call(linkIn(emails[0].text));
    const again = await call("/sign-up/email", { ...person, password: "somebody else's guess" });
    expect(again.status).toBe(200);
    expect(signedIn(again)).toBe(false);
    expect(emails.at(-1)?.subject).toBe("You already have a My SEO account");
  });

  it("resets a password once per link, signs out other devices and reveals nothing about unknown addresses", async () => {
    await call("/sign-up/email", person);
    const session = await call(linkIn(emails[0].text));
    const cookie = cookiesOf(session).map((value) => value.split(";")[0]).join("; ");
    emails = [];

    expect((await call("/request-password-reset", { email: "nobody@example.com" })).status).toBe(200);
    expect(emails).toEqual([]);

    await call("/request-password-reset", { email: person.email, redirectTo: "/reset-password" });
    const redirect = await call(linkIn(emails[0].text));
    const token = new URL(redirect.headers.get("location")!, env.appUrl).searchParams.get("token");

    const newPassword = "a brand new password";
    expect((await call("/reset-password", { newPassword, token })).status).toBe(200);
    expect((await call("/reset-password", { newPassword: "a second attempt", token })).status).toBe(400);
    expect(await (await call("/get-session", undefined, cookie)).json()).toBeNull();
    expect((await call("/sign-in/email", person)).status).toBe(401);
    expect(signedIn(await call("/sign-in/email", { ...person, password: newPassword }))).toBe(true);
  });
});
