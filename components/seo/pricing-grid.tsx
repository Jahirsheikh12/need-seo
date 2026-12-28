"use client";

import { useState } from "react";
import { LoaderCircle } from "lucide-react";
import type { PlanTier } from "@/lib/contracts";
import { PLAN_DISPLAY } from "@/lib/plans";
import { Button } from "@/components/ui/button";
import { ToolArt } from "@/components/seo/art";
import { Reveal } from "@/components/seo/motion";
import { Odometer, vars } from "@/components/seo/score";
import type { ToolSlug } from "@/lib/tools";
import { cn } from "@/lib/utils";

const FEATURES: Record<PlanTier, string[]> = {
  FREE: ["3 scans/month", "1 bulk run trial", "Basic tools", "Community support"],
  PRO: ["Unlimited scans", "Bulk + compare", "Export + share reports", "Priority support"],
  AI: ["Everything in Pro", "AEO/GEO/PSEO scoring", "Higher AI monthly credits", "Dedicated support"],
};

const PLAN_ART: Record<PlanTier, ToolSlug> = { FREE: "serp", PRO: "bulk", AI: "ai-suite" };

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
      <Reveal replay className="grid items-stretch gap-4 lg:grid-cols-3">
        {(Object.keys(PLAN_DISPLAY) as PlanTier[]).map((tier, i) => {
          const plan = PLAN_DISPLAY[tier];
          const active = tier === currentPlan;
          const recommended = tier === "PRO";
          const [, currency, amount, period] = plan.price.match(/^(\D*)(\d+)(.*)$/) ?? ["", "", "0", ""];
          return (
            <div
              key={tier}
              className={cn("m-rise relative flex flex-col rounded-3xl border bg-card p-3", recommended && "border-primary ring-4 ring-primary/15")}
              style={vars({ "--d": `${i * 80}ms` })}
            >
              <div className={cn("relative grid place-items-center rounded-2xl py-6", recommended ? "bg-primary/10" : "bg-muted/60")}>
                <ToolArt slug={PLAN_ART[tier]} className="h-28" />
                {recommended ? (
                  <span className="absolute right-3 top-3 rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Most popular</span>
                ) : null}
              </div>
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xl font-bold">{plan.name}</h2>
                  {active ? <span className="rounded-full bg-primary/12 px-3 py-1 text-xs font-semibold text-primary">Current</span> : null}
                </div>
                <p className="mt-4 text-5xl font-bold leading-[1.15] tracking-tight">
                  {currency}<Odometer value={Number(amount)} />
                  {period ? <span className="ml-1 text-lg font-medium tracking-normal text-muted-foreground">{period}</span> : null}
                </p>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{plan.description}</p>
                <ul className="mb-8 mt-6 space-y-3 text-sm">
                  {FEATURES[tier].map((feature, j) => (
                    <li key={feature} className="flex items-start gap-2.5">
                      <svg viewBox="0 0 16 16" aria-hidden className="mt-0.5 size-4 shrink-0 fill-none stroke-primary" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 8.5l3.3 3.3L13 5" pathLength="1" className="m-draw" style={vars({ "--d": `${300 + i * 80 + j * 90}ms` })} />
                      </svg>
                      {feature}
                    </li>
                  ))}
                </ul>
                <Button
                  className="mt-auto w-full"
                  size="lg"
                  variant={active || !recommended ? "outline" : "default"}
                  disabled={active || pending !== null || tier === "FREE"}
                  onClick={() => upgradeTo(tier)}
                >
                  {pending === tier ? <LoaderCircle className="animate-spin" /> : null}
                  {active ? "Active" : tier === "FREE" ? "Included" : `Choose ${plan.name}`}
                </Button>
              </div>
            </div>
          );
        })}
      </Reveal>
      {message ? <p role="status" className="m-rise text-center text-sm text-muted-foreground">{message}</p> : null}
    </div>
  );
}
