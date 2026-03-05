import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { getAuthSessionOnServer } from "@/lib/auth-session";
import { reconcileUserEntitlement } from "@/lib/billing/reconciliation";
import { USER_COOKIE } from "@/lib/session";
import { getOrCreateUser, getUsage } from "@/lib/store";
import { resetIfNeeded } from "@/lib/usage";

export async function currentUserContext(options?: { userId?: string }) {
  const session = options?.userId ? null : await getAuthSessionOnServer();
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(USER_COOKIE)?.value;
  const userId = options?.userId ?? session?.userId ?? cookieValue ?? randomUUID();
  const isAuthenticated = Boolean(options?.userId || session);
  const user = isAuthenticated ? (await reconcileUserEntitlement(userId)).user : await getOrCreateUser(userId);
  const usage = resetIfNeeded(await getUsage(userId), user.plan);

  return {
    user,
    usage,
    auth: session,
    isAuthenticated,
    needsCookieBootstrap: !options?.userId && !session && !cookieValue,
  };
}
