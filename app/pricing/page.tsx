import { PricingGrid } from "@/components/seo/pricing-grid";
import { currentUserContext } from "@/lib/user-context";

export default async function PricingPage() {
  const { user } = await currentUserContext();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">Pricing</h1>
        <p className="text-sm text-slate-600">Plan upgrades use Dodo checkout in live mode, or instant switch in mock mode.</p>
      </div>
      <PricingGrid currentPlan={user.plan} />
    </div>
  );
}
