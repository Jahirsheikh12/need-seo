"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlanTier } from "@/lib/contracts";
import { cn } from "@/lib/utils";

export type Plan = { tier: PlanTier; name: string; price: string; description: string; features: string[] };

/** Without `currentPlan` (the home page) the paid plans link to the pricing page. */
export function PricingGrid({ plans, currentPlan }: { plans: Plan[]; currentPlan?: PlanTier }) {
  const router = useRouter();
  const [pending, setPending] = useState<PlanTier | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function upgradeTo(tier: PlanTier) {
    setPending(tier);
    setMessage(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      if (response.status === 401) {
        router.push("/sign-up?next=/pricing");
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { error?: string; checkoutUrl?: string };
      if (!response.ok) throw new Error(payload.error ?? "Checkout didn't open. Try again.");
      if (payload.checkoutUrl) window.location.assign(payload.checkoutUrl);
      else window.location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout didn't open. Try again.");
      setPending(null);
    }
  }

  return (
    <div>
      <ul className="grid gap-4 lg:grid-cols-3 lg:gap-6">
        {plans.map(({ tier, name, price, description, features }) => {
          const recommended = tier === "PRO";
          const [amount, period] = price.split("/");
          const style = "mt-6 w-full";
          const variant = recommended ? "default" : "outline";
          return (
            <li key={tier} className={cn("flex flex-col rounded-2xl border bg-card p-6 lg:p-7", recommended && "border-primary")}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-2xl">{name}</h3>
                {tier === currentPlan ? <span className="text-[15px] font-medium text-primary">Your plan</span> : null}
              </div>
              <p className="mt-4 font-display text-4xl tracking-tight">{amount}<span className="ml-1.5 font-sans text-base tracking-normal text-muted-foreground">{period ? "a month" : "always"}</span></p>
              <p className="mt-3 lg:min-h-12">{description}</p>
              {tier === "FREE" ? (
                <Button asChild variant={variant} className={style}><Link href="/#audit">Start free</Link></Button>
              ) : !currentPlan ? (
                <Button asChild variant={variant} className={style}><Link href="/pricing">Get {name}{recommended ? <ArrowRight /> : null}</Link></Button>
              ) : (
                <Button variant={variant} className={style} disabled={tier === currentPlan || pending !== null} onClick={() => upgradeTo(tier)}>
                  {tier === currentPlan ? "Active" : `Get ${name}`}
                  {pending === tier ? <LoaderCircle className="animate-spin" /> : recommended && tier !== currentPlan ? <ArrowRight /> : null}
                </Button>
              )}
              <ul className="mt-6 space-y-2.5 border-t pt-5">
                {features.map((feature) => <li key={feature} className="flex gap-3"><Check aria-hidden className="mt-1 size-4 shrink-0 text-primary" />{feature}</li>)}
              </ul>
            </li>
          );
        })}
      </ul>
      {message ? <p role="alert" className="mt-6 font-medium text-destructive">{message}</p> : null}
    </div>
  );
}
