import { afterEach, describe, expect, it } from "bun:test";
import { NextRequest, NextResponse } from "next/server";
import { resolveRequestIdentity, setAnonymousIdentityCookie } from "../../lib/request-identity";
import { authSecret, readVisitorId, signVisitorId } from "../../lib/session";

const env = process.env as Record<string, string | undefined>;
const original = { NODE_ENV: env.NODE_ENV, BETTER_AUTH_SECRET: env.BETTER_AUTH_SECRET };

function restore(key: keyof typeof original) {
  if (original[key] === undefined) delete env[key];
  else env[key] = original[key];
}

function identityFor(cookie?: string) {
  return resolveRequestIdentity(
    new NextRequest("http://localhost/", { headers: cookie ? { cookie: `seo_uid=${cookie}` } : {} }),
  );
}

describe("visitor identity", () => {
  afterEach(() => {
    restore("NODE_ENV");
    restore("BETTER_AUTH_SECRET");
  });

  it("recognises a visitor by the cookie it set", async () => {
    const first = await identityFor();
    expect(first.shouldSetAnonymousCookie).toBe(true);

    const response = NextResponse.json({});
    setAnonymousIdentityCookie(response, first);
    const again = await identityFor(response.cookies.get("seo_uid")?.value);
    expect(again).toMatchObject({ userId: first.userId, shouldSetAnonymousCookie: false });
  });

  it("ignores cookies it didn't sign", async () => {
    const signed = signVisitorId("someone");
    const other = signVisitorId("someone-else").split(".")[1];
    for (const forged of ["someone", "someone.", `someone.${other}`, `${signed}x`, `${signed}.x`, `.${other}`]) {
      expect(readVisitorId(forged)).toBeUndefined();
      expect((await identityFor(forged)).userId).not.toBe("someone");
    }
  });

  it("refuses to run in production without a real secret", () => {
    env.NODE_ENV = "production";
    for (const weak of [undefined, "", "change-me-in-production", "short"]) {
      if (weak === undefined) delete env.BETTER_AUTH_SECRET;
      else env.BETTER_AUTH_SECRET = weak;
      expect(() => authSecret()).toThrow("BETTER_AUTH_SECRET");
    }
    env.BETTER_AUTH_SECRET = "k".repeat(48);
    expect(authSecret()).toBe("k".repeat(48));
  });
});
