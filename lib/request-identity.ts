import { randomUUID } from "node:crypto";
import type { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest } from "@/lib/auth-session";
import { USER_COOKIE } from "@/lib/session";

export interface RequestIdentity {
  userId: string;
  isAuthenticated: boolean;
  shouldSetAnonymousCookie: boolean;
}

export async function resolveRequestIdentity(request: NextRequest): Promise<RequestIdentity> {
  const authSession = await getAuthSessionFromRequest(request);
  if (authSession?.userId) {
    return {
      userId: authSession.userId,
      isAuthenticated: true,
      shouldSetAnonymousCookie: false,
    };
  }

  const cookieUserId = request.cookies.get(USER_COOKIE)?.value;
  if (cookieUserId) {
    return {
      userId: cookieUserId,
      isAuthenticated: false,
      shouldSetAnonymousCookie: false,
    };
  }

  return {
    userId: randomUUID(),
    isAuthenticated: false,
    shouldSetAnonymousCookie: true,
  };
}

export function setAnonymousIdentityCookie(response: NextResponse, identity: RequestIdentity) {
  if (!identity.shouldSetAnonymousCookie) {
    return;
  }

  response.cookies.set(USER_COOKIE, identity.userId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
}
