import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

export interface AuthSessionUser {
  userId: string;
  email?: string | null;
  name?: string | null;
}

async function sessionFromHeaders(inputHeaders: Headers): Promise<AuthSessionUser | null> {
  const authApi = auth.api as unknown as {
    getSession: (input: { headers: Headers }) => Promise<{
      session?: unknown;
      user?: {
        id?: string;
        email?: string | null;
        name?: string | null;
      } | null;
    } | null>;
  };

  try {
    const session = await authApi.getSession({ headers: inputHeaders });
    if (!session?.user?.id || !session?.session) {
      return null;
    }
    return {
      userId: session.user.id,
      email: session.user.email ?? null,
      name: session.user.name ?? null,
    };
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
