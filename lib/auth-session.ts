import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/auth";

export interface AuthSessionUser {
  userId: string;
  email?: string | null;
  name?: string | null;
}

async function sessionFromHeaders(inputHeaders: Headers): Promise<AuthSessionUser | null> {
  const auth = await getAuth();
  try {
    const session = await auth.api.getSession({ headers: inputHeaders });
    return session && { userId: session.user.id, email: session.user.email, name: session.user.name };
  } catch {
    return null;
  }
}

export async function getAuthSessionOnServer(): Promise<AuthSessionUser | null> {
  const serverHeaders = await headers();
  return sessionFromHeaders(serverHeaders as unknown as Headers);
}

export async function getAuthSessionFromRequest(request: NextRequest): Promise<AuthSessionUser | null> {
  return sessionFromHeaders(request.headers);
}

export async function requireAuthSession(nextPath: string): Promise<AuthSessionUser> {
  const session = await getAuthSessionOnServer();
  if (!session) {
    redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  }
  return session;
}
