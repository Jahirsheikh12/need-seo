import { createHmac, timingSafeEqual } from "node:crypto";
import { isSecureAuthSecret } from "@/lib/ops-preflight";

export const USER_COOKIE = "seo_uid";

/** Signs sessions and visitor cookies. Production refuses to run without a real one. */
export function authSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (process.env.NODE_ENV !== "production") return secret || "dev-only-secret-never-used-in-production";
  if (!secret || !isSecureAuthSecret(secret)) {
    throw new Error("BETTER_AUTH_SECRET must be a random value of 32 or more characters in production.");
  }
  return secret;
}

function signature(visitorId: string): string {
  return createHmac("sha256", authSecret()).update(`visitor:${visitorId}`).digest("base64url");
}

export function signVisitorId(visitorId: string): string {
  return `${visitorId}.${signature(visitorId)}`;
}

/** The visitor's ID, or undefined unless we issued this cookie. */
export function readVisitorId(cookie: string | undefined): string | undefined {
  const [visitorId, given, ...rest] = cookie?.split(".") ?? [];
  if (!visitorId || !given || rest.length) return undefined;
  const expected = Buffer.from(signature(visitorId));
  const actual = Buffer.from(given);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? visitorId : undefined;
}
