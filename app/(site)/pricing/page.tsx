import type { Metadata } from "next";
import { LIMIT_ROWS, PLANS } from "@/components/seo/plans";
import { PricingGrid } from "@/components/seo/pricing-grid";
import { currentUser } from "@/lib/user-context";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Free for three audits a month. Pro is $19 a month and AI Suite is $49.",
  alternates: { canonical: "/pricing" },
};

const INCLUDED = ["All 17 tools", "Share links", "PDF, Markdown and JSON downloads"];

export default async function PricingPage() {
  const user = await currentUser();

  return (
    <div className="space-y-20">
      <header className="max-w-3xl">
        <h1 className="h1">SEO audit plans and prices</h1>
        <p className="mt-5 text-lg">Start free with three audits a month. Pay when you need bigger sites, weekly checks or more AI credits.</p>
      </header>
      <h2 className="sr-only">Plans</h2>
      <PricingGrid plans={PLANS} currentPlan={user?.plan ?? "FREE"} />
      <section>
        <h2 className="h2">Limits side by side</h2>
        <table className="mt-8 w-full table-fixed text-left">
          <thead>
            <tr className="border-b align-bottom">
              <th scope="col" className="w-2/5 py-3 pr-3 font-normal text-muted-foreground">Each plan</th>
              {PLANS.map(({ tier, name }) => <th key={tier} scope="col" className="py-3 pr-2 font-medium">{name}</th>)}
            </tr>
          </thead>
          <tbody>
            {[...LIMIT_ROWS, ...INCLUDED.map((label) => ({ label, values: ["Yes", "Yes", "Yes"] }))].map(({ label, values }) => (
              <tr key={label} className="border-b">
                <th scope="row" className="py-4 pr-3 font-normal">{label}</th>
                {values.map((value, i) => <td key={PLANS[i].tier} className="py-4 pr-2 text-[15px] break-words tabular-nums sm:text-base">{value}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
