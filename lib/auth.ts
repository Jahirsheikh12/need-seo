import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { type Db, getDb } from "@/lib/db";
import { authAccount, authSession, authUser, authVerification } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { authSecret } from "@/lib/session";

function createAuth(db: Db) {
  return betterAuth({
    baseURL: env.appUrl,
    basePath: "/api/auth",
    secret: authSecret(),
    emailAndPassword: {
      enabled: true,
    },
    trustedOrigins: [env.appUrl],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user: authUser, session: authSession, account: authAccount, verification: authVerification },
    }),
  });
}

let cached: { db: Db; auth: ReturnType<typeof createAuth> } | undefined;

export async function getAuth() {
  const db = await getDb();
  if (cached?.db !== db) cached = { db, auth: createAuth(db) };
  return cached.auth;
}
