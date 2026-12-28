import Link from "next/link";
import { DetailList } from "@/components/seo/detail-list";
import { UsageMeters } from "@/components/seo/usage-meters";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import { currentUserContext } from "@/lib/user-context";

export default async function BillingSettingsPage() {
  const session = await requireAuthSession("/settings/billing");
  const { user, usage } = await currentUserContext({ userId: session.userId });

  return (
    <div className="m-rise space-y-10">
      <div>
        <h1 className="text-3xl font-bold">Billing Settings</h1>
        <p className="mt-1 text-muted-foreground">Monitor usage and manage your subscription</p>
      </div>

      <UsageMeters usage={usage} plan={user.plan} />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Current subscription</h2>
          <Button asChild>
            <Link href="/pricing">Manage plans</Link>
          </Button>
        </div>
        <DetailList rows={[["Account", session.email ?? session.userId], ["Plan", user.plan]]} />
      </section>
    </div>
  );
}
