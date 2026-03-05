import { betterAuth } from "better-auth";
import { toNextJsHandler } from "better-auth/next-js";
import { convexAuthAdapter } from "@/lib/auth-convex-adapter";
import { env } from "@/lib/env";

export const auth = betterAuth({
  baseURL: env.appUrl,
  basePath: "/api/auth",
  secret:
    process.env.BETTER_AUTH_SECRET ??
    "dev-only-better-auth-secret-change-this-in-production-12345",
  emailAndPassword: {
    enabled: true,
  },
  trustedOrigins: [env.appUrl],
  ...(env.convexUrl ? { database: convexAuthAdapter } : {}),
});

export const authHandlers = toNextJsHandler(auth);
