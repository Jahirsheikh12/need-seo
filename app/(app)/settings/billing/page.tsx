import type { Metadata } from "next";
import Link from "next/link";
import { UsageMeters } from "@/components/seo/usage-meters";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import { PLAN_DISPLAY } from "@/lib/plans";
import { currentUserContext } from "@/lib/user-context";

export const metadata: Metadata = { title: "Plan and usage" };

export default async function BillingSettingsPage() {
  const session = await requireAuthSession("/settings/billing");
  const { user, usage } = await currentUserContext({ userId: session.userId });
  const plan = PLAN_DISPLAY[user.plan];

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl">{plan.name} plan, {plan.price}</h2>
          <p className="mt-2 text-muted-foreground">{plan.description}</p>
        </div>
        <Button asChild><Link href="/pricing">Change plan</Link></Button>
      </section>
      <section>
        <h2 className="text-2xl">Used this month</h2>
        <div className="mt-4"><UsageMeters usage={usage} plan={user.plan} /></div>
      </section>
    </div>
  );
}
