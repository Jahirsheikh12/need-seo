import { redirect } from "next/navigation";
import { AuthForm, type AuthMode } from "@/components/seo/auth-form";
import { EXAMPLE } from "@/components/seo/example-report";
import { levelOf, ScoreGauge } from "@/components/seo/score";
import { googleSignIn } from "@/lib/auth";
import { getAuthSessionOnServer } from "@/lib/auth-session";

/** Only paths on this site: "//host" and "/\host" would leave it. */
function safePath(next?: string) {
  return next && /^\/(?![/\\])/.test(next) ? next : "/dashboard";
}

export async function AuthPage({ mode, next, token, notice, title, lead }: { mode: AuthMode; next?: string; token?: string; notice?: string; title: string; lead: string }) {
  const nextPath = safePath(next);
  // Resetting a password also works while signed in
  if (mode !== "reset" && (await getAuthSessionOnServer())) redirect(nextPath);
  const fixes = EXAMPLE.checks.filter((check) => levelOf(check) !== "passed").slice(0, 5);

  return (
    <div className="grid items-stretch gap-16 lg:grid-cols-2">
      <div className="mx-auto w-full max-w-md lg:mx-0 lg:py-6">
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
        <p className="mt-4 text-lg">{lead}</p>
        <AuthForm mode={mode} nextPath={nextPath} token={token} notice={notice} google={googleSignIn} />
      </div>
      <div aria-hidden className="hidden items-center overflow-hidden rounded-2xl bg-ground p-12 lg:flex">
        <div className="w-full rounded-lg border border-foreground/10 bg-card p-7">
          <div className="flex items-center gap-5">
            <ScoreGauge score={EXAMPLE.overallScore} className="size-24 text-[0.7rem]" />
            <p className="font-display text-2xl tracking-tight">example.com</p>
          </div>
          <ul className="mt-6 divide-y border-t">
            {fixes.map((check) => <li key={check.key} className="flex justify-between gap-6 py-3.5"><span>{check.recommendation}</span><span className="shrink-0 tabular-nums">−{check.scoreImpact}</span></li>)}
          </ul>
        </div>
      </div>
    </div>
  );
}
