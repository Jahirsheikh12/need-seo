"use client";

import { useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import type { PlanTier } from "@/lib/contracts";
import { PLAN_DISPLAY } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

const FEATURES: Record<PlanTier, string[]> = {
  FREE: ["3 scans/month", "1 bulk run trial", "Basic tools"],
  PRO: ["Unlimited scans", "Bulk + compare", "Export + share reports"],
  AI: ["Everything in Pro", "AEO/GEO/PSEO scoring", "Higher AI monthly credits"],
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
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        {(Object.keys(PLAN_DISPLAY) as PlanTier[]).map((tier) => {
          const plan = PLAN_DISPLAY[tier];
          const active = tier === currentPlan;
          return (
            <Card key={tier} className={active ? "border-cyan-500 shadow-lg" : "border-slate-200"}>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>{plan.name}</span>
                  {active ? <span className="text-xs text-cyan-600">Current</span> : null}
                </CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="mb-4 text-3xl font-semibold text-slate-900">{plan.price}</p>
                <ul className="space-y-2 text-sm text-slate-600">
                  {FEATURES[tier].map((feature) => (
                    <li key={feature} className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-emerald-600" />
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>
              <CardFooter>
                <Button
                  className="w-full"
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
      {message ? <p className="text-sm text-slate-600">{message}</p> : null}
    </div>
  );
}
