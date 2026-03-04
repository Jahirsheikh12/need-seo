import { cookies } from "next/headers";
import { randomUUID } from "node:crypto";

export const USER_COOKIE = "seo_uid";

export async function getOrCreateUserIdFromServer(): Promise<{ userId: string; isNew: boolean }> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(USER_COOKIE)?.value;
  if (existing) {
    return { userId: existing, isNew: false };
  }
  return { userId: randomUUID(), isNew: true };
}
