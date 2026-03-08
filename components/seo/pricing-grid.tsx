"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle, Star } from "lucide-react";
import type { PlanTier } from "@/lib/contracts";
import { PLAN_DISPLAY } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES: Record<PlanTier, string[]> = {
  FREE: ["3 scans/month", "1 bulk run trial", "Basic tools", "Community support"],
  PRO: ["Unlimited scans", "Bulk + compare", "Export + share reports", "Priority support"],
  AI: ["Everything in Pro", "AEO/GEO/PSEO scoring", "Higher AI monthly credits", "Dedicated support"],
};

export function PricingGrid({ currentPlan }: { currentPlan: PlanTier }) {
  const [pending, setPending] = useState<PlanTier | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function upgradeTo(tier: PlanTier) {
    if (tier === "FREE") return;
    setPending(tier);
    setMessage(null);
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tier }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        checkoutUrl?: string;
      };
      if (!response.ok) {
        setMessage(payload.error ?? "Upgrade failed");
      } else {
        if (payload.checkoutUrl) {
          window.location.assign(payload.checkoutUrl);
          return;
        }
        setMessage(payload.message ?? `Plan switched to ${tier}`);
        window.location.reload();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Upgrade failed");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid items-stretch gap-6 md:grid-cols-3">
        {(Object.keys(PLAN_DISPLAY) as PlanTier[]).map((tier) => {
          const plan = PLAN_DISPLAY[tier];
          const active = tier === currentPlan;
          const recommended = tier === "PRO";
          return (
            <Card
              key={tier}
              className={`relative flex h-full flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-xl ${
                recommended ? "ring-2 ring-emerald-500 shadow-lg shadow-emerald-500/10" : ""
              }`}
            >
              {recommended ? (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-1.5 text-xs font-bold text-white shadow-lg shadow-emerald-500/30">
                  <Star className="size-3" />
                  Most Popular
                </div>
              ) : null}
              <CardHeader className="pt-8">
                <CardTitle className="flex items-center justify-between text-xl">
                  <span>{plan.name}</span>
                  {active ? (
                    <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-600 ring-1 ring-inset ring-emerald-500/20 dark:text-emerald-400">Current</span>
                  ) : null}
                </CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                <p className="mb-8 text-5xl font-extrabold tracking-tight text-foreground">{plan.price}</p>
                <ul className="flex-1 space-y-3.5 text-sm">
                  {FEATURES[tier].map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter className="mt-auto">
                <Button
                  className="w-full"
                  size="lg"
                  variant={active ? "outline" : "default"}
                  disabled={active || pending !== null || tier === "FREE"}
                  onClick={() => upgradeTo(tier)}
                >
                  {pending === tier ? <LoaderCircle className="size-4 animate-spin" /> : null}
                  {active ? "Active" : tier === "FREE" ? "Included" : `Choose ${plan.name}`}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>
      {message ? <p className="text-center text-sm text-muted-foreground">{message}</p> : null}
    </div>
  );
}
