"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type AuthMode = "sign-in" | "sign-up" | "forgot" | "reset";

type Props = { mode: AuthMode; nextPath: string; token?: string; notice?: string; google: boolean };

const SUBMIT: Record<AuthMode, string> = {
  "sign-in": "Sign in",
  "sign-up": "Create account",
  forgot: "Send reset link",
  reset: "Save new password",
};

const link = "inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4";

function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className="size-5">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export function AuthForm({ mode, nextPath, token, notice, google }: Props) {
  const router = useRouter();
  const [longEnough, setLongEnough] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState<"form" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const choosesPassword = mode === "sign-up" || mode === "reset";
  const withNext = (path: string) => `${path}?next=${encodeURIComponent(nextPath)}`;

  /** Runs one auth request and shows what went wrong, if anything. */
  async function run(kind: "form" | "google", request: () => Promise<string | null | undefined>) {
    setPending(kind);
    setError(null);
    try {
      setError((await request()) ?? null);
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(null);
    }
  }

  function continueToApp() {
    router.push(nextPath);
    router.refresh();
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Read from the inputs, not state: people type and browsers autofill before React is ready.
    // The inputs have no `name`, so a submit without JavaScript can't put the password in the URL.
    const form = event.currentTarget;
    const valueOf = (id: string) => form.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "";
    const [name, email, password] = [valueOf("name"), valueOf("email"), valueOf("password")];

    void run("form", async () => {
      if (mode === "forgot") {
        const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
        if (error) return error.message ?? "We couldn't send the link. Try again.";
        setSent(`If ${email} has an account, a link to choose a new password is on its way.`);
        return;
      }
      if (mode === "reset") {
        const { error } = await authClient.resetPassword({ newPassword: password, token });
        if (error?.code === "INVALID_TOKEN") return "This link has expired. Ask for a new one.";
        if (error) return error.message ?? "We couldn't save the password. Try again.";
        router.push("/sign-in?reset=1");
        return;
      }
      if (mode === "sign-up") {
        const { data, error } = await authClient.signUp.email({ name, email, password, callbackURL: nextPath });
        if (error) return error.message ?? "We couldn't create the account. Try again.";
        if (data.token) continueToApp();
        else setSent(`We sent a link to ${email}. Open it to finish creating your account.`);
        return;
      }
      const { error } = await authClient.signIn.email({ email, password, callbackURL: nextPath });
      if (error?.code === "EMAIL_NOT_VERIFIED") {
        setSent(`Your email isn't confirmed yet. We sent a new link to ${email}. Open it to sign in.`);
        return;
      }
      if (error) return error.message ?? "We couldn't sign you in. Try again.";
      continueToApp();
    });
  }

  function continueWithGoogle() {
    void run("google", async () => {
      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL: nextPath,
        errorCallbackURL: withNext("/sign-in"),
      });
      return error && (error.message ?? "Google sign-in didn't open. Try again.");
    });
  }

  if (sent) {
    return (
      <div role="status" className="mt-8 rounded-lg border bg-card p-6">
        <h2 className="text-2xl">Check your email</h2>
        <p className="mt-3 break-words">{sent}</p>
        <p className="mt-3 text-muted-foreground">Nothing after a few minutes? Look in your spam folder.</p>
        <button type="button" onClick={() => setSent(null)} className={cn(link, "mt-2 cursor-pointer")}>Try again</button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-6">
      {notice && !error ? <p role="status" className="rounded-lg bg-muted px-4 py-3 font-medium">{notice}</p> : null}
      {google && (mode === "sign-in" || mode === "sign-up") ? (
        <>
          <Button type="button" variant="outline" size="lg" className="w-full" disabled={pending !== null} onClick={continueWithGoogle}>
            {pending === "google" ? <LoaderCircle className="animate-spin" /> : <GoogleLogo />}
            Continue with Google
          </Button>
          <p className="flex items-center gap-4 text-sm text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">or use your email</p>
        </>
      ) : null}
      {mode === "sign-up" ? (
        <label className="block text-[15px] font-medium">
          Name
          <Input id="name" placeholder="Full name" autoComplete="name" required className="mt-2" />
        </label>
      ) : null}
      {mode !== "reset" ? (
        <label className="block text-[15px] font-medium">
          Email
          <Input id="email" type="email" placeholder="you@example.com" autoComplete="email" required className="mt-2" />
        </label>
      ) : null}
      {mode !== "forgot" ? (
        <div>
          <label htmlFor="password" className="block text-[15px] font-medium">{mode === "reset" ? "New password" : "Password"}</label>
          <div className="relative mt-2">
            <Input id="password" type={showPassword ? "text" : "password"} onChange={(e) => setLongEnough(e.target.value.length >= 8)} placeholder="••••••••" autoComplete={choosesPassword ? "new-password" : "current-password"} aria-describedby={choosesPassword ? "password-rule" : undefined} required minLength={8} className="pr-13" />
            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0.5 grid w-11 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground">
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          </div>
          {choosesPassword ? (
            <p id="password-rule" className={cn("mt-2 flex items-center gap-1.5 text-sm transition-colors", longEnough ? "text-good" : "text-muted-foreground")}>
              <svg viewBox="0 0 16 16" aria-hidden className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {longEnough ? <path d="M3 8.5l3.3 3.3L13 5" pathLength="1" className="m-draw" /> : <circle cx="8" cy="8" r="5" />}
              </svg>
              At least 8 characters
            </p>
          ) : null}
          {mode === "sign-in" ? <Link href="/forgot-password" className={link}>Forgot your password?</Link> : null}
        </div>
      ) : null}
      {error ? <p role="alert" className="rounded-lg bg-bad/8 px-4 py-3 font-medium text-bad">{error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending !== null}>
        {pending === "form" ? <LoaderCircle className="animate-spin" /> : null}
        {SUBMIT[mode]}
      </Button>
      {mode === "sign-in" ? (
        <p>Need an account? <Link href={withNext("/sign-up")} className={link}>Create one</Link></p>
      ) : mode === "sign-up" ? (
        <p>Already have an account? <Link href={withNext("/sign-in")} className={link}>Sign in</Link></p>
      ) : (
        <p>{mode === "reset" ? <Link href="/forgot-password" className={link}>Get a new link</Link> : <Link href="/sign-in" className={link}>Back to sign in</Link>}</p>
      )}
    </form>
  );
}
