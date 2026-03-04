import { betterAuth } from "better-auth";
import { toNextJsHandler } from "better-auth/next-js";

// Better Auth is configured in stateless mode for local development.
// Replace with Convex-backed persistence in production wiring.
export const auth = betterAuth({
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  basePath: "/api/auth",
  secret:
    process.env.BETTER_AUTH_SECRET ??
    "dev-only-better-auth-secret-change-this-in-production-12345",
  emailAndPassword: {
    enabled: true,
  },
  trustedOrigins: [process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"],
});

export const authHandlers = toNextJsHandler(auth);
