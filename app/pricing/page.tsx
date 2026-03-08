import { PricingGrid } from "@/components/seo/pricing-grid";
import { currentUserContext } from "@/lib/user-context";

export default async function PricingPage() {
  const { user } = await currentUserContext();

  return (
    <div className="space-y-12 pt-8">
      <div className="text-center">
        <p className="text-sm font-semibold uppercase tracking-widest text-emerald-500">Pricing</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-5xl">
          Simple, transparent pricing
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
          Pick the plan that fits your workflow. Upgrade or downgrade at any time.
        </p>
      </div>
      <PricingGrid currentPlan={user.plan} />
    </div>
  );
}
