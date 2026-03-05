import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export default async function BillingSettingsPage() {
  const session = await requireAuthSession("/settings/billing");
  const { user, usage } = await currentUserContext({ userId: session.userId });

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-slate-900">Billing Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Current subscription</CardTitle>
          <CardDescription>Dodo webhook endpoint is active at /api/webhooks/dodo.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-700">
          <p>Account: {session.email ?? session.userId}</p>
          <p>Plan: {user.plan}</p>
          <p>Scans used this month: {usage.scansUsedThisMonth}</p>
          <p>Bulk runs used: {usage.bulkRunsUsedThisMonth}</p>
          <p>AI credits used: {usage.aiCreditsUsedThisMonth}</p>
          <Button asChild>
            <Link href="/pricing">Manage plans</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
