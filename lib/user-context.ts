import { cookies } from "next/headers";
import { getAuthSessionOnServer } from "@/lib/auth-session";
import { reconcileUserEntitlement } from "@/lib/billing/reconciliation";
import type { UserProfile } from "@/lib/contracts";
import { readVisitorId, USER_COOKIE } from "@/lib/session";
import { getOrCreateUser, getUsage } from "@/lib/store";

/** The signed-in user or returning visitor. New visitors have no user until they do something. */
export async function currentUser(): Promise<UserProfile | undefined> {
  const session = await getAuthSessionOnServer();
  if (session) return (await reconcileUserEntitlement(session.userId)).user;

  const visitorId = readVisitorId((await cookies()).get(USER_COOKIE)?.value);
  return visitorId ? getOrCreateUser(visitorId) : undefined;
}

export async function signedInUserContext(userId: string) {
  const { user } = await reconcileUserEntitlement(userId);
  return { user, usage: await getUsage(userId) };
}
