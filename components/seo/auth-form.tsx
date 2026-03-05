"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { signInWithEmail, signUpWithEmail } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type AuthMode = "sign-in" | "sign-up";

export function AuthForm({ mode, nextPath }: { mode: AuthMode; nextPath: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = mode === "sign-in" ? "Sign in" : "Create account";
  const description = mode === "sign-in" ? "Access your dashboard, billing, and reports." : "Create your account to save scans and manage plan usage.";
  const submitLabel = mode === "sign-in" ? "Sign in" : "Create account";

  const secondaryAction = useMemo(() => {
    if (mode === "sign-in") {
      return {
        label: "Need an account?",
        href: `/sign-up?next=${encodeURIComponent(nextPath)}`,
        linkText: "Create one",
      };
    }
    return {
      label: "Already have an account?",
      href: `/sign-in?next=${encodeURIComponent(nextPath)}`,
      linkText: "Sign in",
    };
  }, [mode, nextPath]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      let result: { error?: { message?: string } | null };

      if (mode === "sign-in") {
        result = await signInWithEmail({
          email,
          password,
        });
      } else {
        result = await signUpWithEmail({
          name,
          email,
          password,
        });
      }

      if (result?.error) {
        setError(result.error.message ?? "Authentication failed");
        return;
      }

      router.push(nextPath || "/dashboard");
      router.refresh();
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Authentication failed");
    } finally {
      setPending(false);
    }
  }

  return (
    <Card className="mx-auto w-full max-w-md border-slate-200">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          {mode === "sign-up" ? (
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Full name"
              autoComplete="name"
              required
            />
          ) : null}
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <Input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
            required
            minLength={8}
          />
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? <LoaderCircle className="size-4 animate-spin" /> : null}
            {submitLabel}
          </Button>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          <p className="text-sm text-slate-600">
            {secondaryAction.label} <Link href={secondaryAction.href} className="font-medium text-cyan-700">{secondaryAction.linkText}</Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
