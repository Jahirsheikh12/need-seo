import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { USER_COOKIE } from "@/lib/session";
import { getOrCreateUser, getUsage } from "@/lib/store";
import { resetIfNeeded } from "@/lib/usage";

export async function currentUserContext() {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(USER_COOKIE)?.value;
  const userId = cookieValue ?? randomUUID();
  const user = getOrCreateUser(userId);
  const usage = resetIfNeeded(getUsage(userId), user.plan);

  return {
    user,
    usage,
    needsCookieBootstrap: !cookieValue,
  };
}
