import Link from "next/link";
import { CreditCard } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export default async function BillingSettingsPage() {
  const session = await requireAuthSession("/settings/billing");
  const { user, usage } = await currentUserContext({ userId: session.userId });

  return (
    <div className="space-y-8 pt-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Billing Settings</h1>
        <p className="mt-1 text-muted-foreground">Monitor usage and manage your subscription</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {([
          ["Scans this month", String(usage.scansUsedThisMonth), "accent-top-cyan"],
          ["Bulk runs used", String(usage.bulkRunsUsedThisMonth), "accent-top-amber"],
          ["AI credits used", String(usage.aiCreditsUsedThisMonth), "accent-top-purple"],
        ] as const).map(([label, value, accent]) => (
          <Card key={label} className={accent}>
            <CardHeader>
              <CardDescription>{label}</CardDescription>
              <p className="text-4xl font-bold tabular-nums font-mono text-foreground">{value}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="accent-top-emerald">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/10">
              <CreditCard className="size-5 text-emerald-500" />
            </div>
            <div>
              <CardTitle>Current subscription</CardTitle>
              <CardDescription>Dodo webhook endpoint is active at /api/webhooks/dodo.</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <dl className="space-y-3">
            {([
              ["Account", session.email ?? session.userId],
              ["Plan", user.plan],
            ] as const).map(([label, value]) => (
              <div key={label} className="flex items-center justify-between rounded-xl border px-4 py-3 text-sm transition-colors hover:bg-accent/50">
                <span className="text-muted-foreground">{label}</span>
                {label === "Plan" ? (
                  <span className="rounded-full bg-emerald-500/10 px-3 py-0.5 text-xs font-semibold text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">{value}</span>
                ) : (
                  <span className="font-medium text-foreground">{value}</span>
                )}
              </div>
            ))}
          </dl>
          <div className="mt-6">
            <Button asChild size="lg">
              <Link href="/pricing">Manage plans</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
