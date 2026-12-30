import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { type Db, getDb } from "@/lib/db";
import { authAccount, authRateLimit, authSession, authUser, authVerification } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { authSecret, readVisitorId, USER_COOKIE } from "@/lib/session";
import { claimVisitorData } from "@/lib/store";

export const googleSignIn = Boolean(env.googleClientId && env.googleClientSecret);

export function createAuth(db: Db) {
  return betterAuth({
    baseURL: env.appUrl,
    basePath: "/api/auth",
    secret: authSecret(),
    trustedOrigins: [env.appUrl],
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: authUser,
        session: authSession,
        account: authAccount,
        verification: authVerification,
        rateLimit: authRateLimit,
      },
    }),
    // On in production. Cloudflare sets this header itself, so callers can't fake their address.
    rateLimit: { storage: "database" },
    advanced: { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } },
    emailAndPassword: {
      enabled: true,
      // Only development without a Resend key lets people in with an unconfirmed address
      requireEmailVerification: process.env.NODE_ENV === "production" || Boolean(env.resendApiKey),
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Reset your My SEO password",
          text: `Choose a new password here:\n${url}\n\nThe link works for one hour. If you didn't ask for this, ignore this email and nothing changes.`,
        }),
      onExistingUserSignUp: ({ user }) =>
        sendEmail({
          to: user.email,
          subject: "You already have a My SEO account",
          text: `Someone tried to create an account with this address, but you already have one.\n\nSign in: ${env.appUrl}/sign-in\nForgot your password? ${env.appUrl}/forgot-password\n\nIf this wasn't you, ignore this email.`,
        }),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) =>
        sendEmail({
          to: user.email,
          subject: "Confirm your email for My SEO",
          text: `Confirm your email address to finish signing in:\n${url}\n\nThe link works for one hour. If you didn't create an account, ignore this email.`,
        }),
    },
    account: {
      // They can open a person's Search Console
      encryptOAuthTokens: true,
      // A later sign-in must not replace the Search Console permission
      updateAccountOnSignIn: false,
      // Many people keep Search Console under another Google address. They have to be signed in here to add it.
      accountLinking: { allowDifferentEmails: true },
    },
    socialProviders: googleSignIn
      ? { google: { clientId: env.googleClientId!, clientSecret: env.googleClientSecret!, prompt: "select_account" } }
      : {},
    databaseHooks: {
      session: {
        create: {
          // Every way of signing in ends here: password, confirmed email or Google
          async after(session, context) {
            const visitorId = readVisitorId(context?.getCookie(USER_COOKIE) ?? undefined);
            if (!context || !visitorId) return;
            try {
              await claimVisitorData(visitorId, session.userId);
              context.setCookie(USER_COOKIE, "", { path: "/", maxAge: 0 });
            } catch (error) {
              // The cookie stays, so the next sign-in tries again
              console.error("Couldn't move a visitor's audits into their account:", error);
            }
          },
        },
      },
    },
  });
}

let cached: { db: Db; auth: ReturnType<typeof createAuth> } | undefined;

export async function getAuth() {
  const db = await getDb();
  if (cached?.db !== db) cached = { db, auth: createAuth(db) };
  return cached.auth;
}
