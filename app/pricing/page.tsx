import { PricingGrid } from "@/components/seo/pricing-grid";
import { currentUserContext } from "@/lib/user-context";

export default async function PricingPage() {
  const { user } = await currentUserContext();

  return (
    <div className="space-y-14 pt-14 sm:pt-20">
      <div className="m-rise max-w-2xl">
        <h1 className="text-4xl font-bold sm:text-6xl">Simple, transparent pricing</h1>
        <p className="mt-5 text-muted-foreground sm:text-lg">
          Pick the plan that fits your workflow. Upgrade or downgrade at any time.
        </p>
      </div>
      <PricingGrid currentPlan={user.plan} />
    </div>
  );
}
