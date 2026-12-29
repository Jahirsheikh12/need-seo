"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { signInWithEmail, signUpWithEmail } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type AuthMode = "sign-in" | "sign-up";

export function AuthForm({ mode, nextPath }: { mode: AuthMode; nextPath: string }) {
  const router = useRouter();
  const [longEnough, setLongEnough] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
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
    // Read from the inputs, not state: people type and browsers autofill before React is ready.
    // The inputs have no `name`, so a submit without JavaScript can't put the password in the URL.
    const form = event.currentTarget;
    const valueOf = (id: string) => form.querySelector<HTMLInputElement>(`#${id}`)?.value ?? "";
    const [name, email, password] = [valueOf("name"), valueOf("email"), valueOf("password")];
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

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-6">
      {mode === "sign-up" ? (
        <label className="block text-[15px] font-medium">
          Name
          <Input id="name" placeholder="Full name" autoComplete="name" required className="mt-2" />
        </label>
      ) : null}
      <label className="block text-[15px] font-medium">
        Email
        <Input id="email" type="email" placeholder="you@example.com" autoComplete="email" required className="mt-2" />
      </label>
      <div>
        <label htmlFor="password" className="block text-[15px] font-medium">Password</label>
        <div className="relative mt-2">
          <Input id="password" type={showPassword ? "text" : "password"} onChange={(e) => setLongEnough(e.target.value.length >= 8)} placeholder="••••••••" autoComplete={mode === "sign-up" ? "new-password" : "current-password"} aria-describedby={mode === "sign-up" ? "password-rule" : undefined} required minLength={8} className="pr-13" />
          <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute inset-y-0 right-0.5 grid w-11 cursor-pointer place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground">
            {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
        {mode === "sign-up" ? (
          <p id="password-rule" className={cn("mt-2 flex items-center gap-1.5 text-sm transition-colors", longEnough ? "text-good" : "text-muted-foreground")}>
            <svg viewBox="0 0 16 16" aria-hidden className="size-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              {longEnough ? <path d="M3 8.5l3.3 3.3L13 5" pathLength="1" className="m-draw" /> : <circle cx="8" cy="8" r="5" />}
            </svg>
            At least 8 characters
          </p>
        ) : null}
      </div>
      {error ? <p role="alert" className="rounded-lg bg-bad/8 px-4 py-3 font-medium text-bad">{error}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? <LoaderCircle className="animate-spin" /> : null}
        {submitLabel}
      </Button>
      <p>
        {secondaryAction.label}{" "}
        <Link href={secondaryAction.href} className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4">{secondaryAction.linkText}</Link>
      </p>
    </form>
  );
}
