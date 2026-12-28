"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { signInWithEmail, signUpWithEmail } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type AuthMode = "sign-in" | "sign-up";

export function AuthForm({ mode, nextPath }: { mode: AuthMode; nextPath: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submitLabel = mode === "sign-in" ? "Sign in" : "Create account";

  const secondaryAction = useMemo(() => {
    if (mode === "sign-in") {
      return { label: "Need an account?", href: `/sign-up?next=${encodeURIComponent(nextPath)}`, linkText: "Create one" };
    }
    return { label: "Already have an account?", href: `/sign-in?next=${encodeURIComponent(nextPath)}`, linkText: "Sign in" };
  }, [mode, nextPath]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      let result: { error?: { message?: string } | null };
      if (mode === "sign-in") {
        result = await signInWithEmail({ email, password });
      } else {
        result = await signUpWithEmail({ name, email, password });
      }
      if (result?.error) { setError(result.error.message ?? "Authentication failed"); return; }
      router.push(nextPath || "/dashboard");
      router.refresh();
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Authentication failed");
    } finally {
      setPending(false);
    }
  }

  const field = "mt-1.5 h-12 rounded-xl bg-card";
  const longEnough = password.length >= 8;

  return (
    <form onSubmit={onSubmit} className="m-rise mt-8 space-y-5" style={{ "--d": "80ms" } as React.CSSProperties}>
      {mode === "sign-up" ? (
        <label className="block text-sm font-medium">
          Name
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" autoComplete="name" required className={field} />
        </label>
      ) : null}
      <label className="block text-sm font-medium">
        Email
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required className={field} />
      </label>
      <div>
        <label className="block text-sm font-medium">
          Password
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} aria-describedby={mode === "sign-up" ? "password-rule" : undefined} required minLength={8} className={field} />
        </label>
        {mode === "sign-up" ? (
          <p id="password-rule" className={cn("mt-2 flex items-center gap-1.5 text-sm transition-colors", longEnough ? "text-primary" : "text-muted-foreground")}>
            <svg viewBox="0 0 16 16" aria-hidden className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {longEnough ? <path d="M3 8.5l3.3 3.3L13 5" pathLength="1" className="m-draw" /> : <circle cx="8" cy="8" r="5" className="opacity-50" />}
            </svg>
            At least 8 characters
          </p>
        ) : null}
      </div>
      {error ? <p role="alert" className="m-rise rounded-xl bg-bad/10 px-4 py-3 text-sm font-medium text-bad">{error}</p> : null}
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : null}
        {submitLabel}
      </Button>
      <p className="text-sm text-muted-foreground">
        {secondaryAction.label}{" "}
        <Link href={secondaryAction.href} className="font-semibold text-primary underline-offset-4 hover:underline">{secondaryAction.linkText}</Link>
      </p>
    </form>
  );
}
