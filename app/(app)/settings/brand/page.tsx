import type { Metadata } from "next";
import Link from "next/link";
import { BrandForm } from "@/components/seo/brand-form";
import { Button } from "@/components/ui/button";
import { requireAuthSession } from "@/lib/auth-session";
import { reportBrand } from "@/lib/brand";
import { PLAN_LIMITS } from "@/lib/plans";
import { signedInUserContext } from "@/lib/user-context";

export const metadata: Metadata = { title: "Your brand" };

export default async function BrandSettingsPage() {
  const session = await requireAuthSession("/settings/brand");
  const { user } = await signedInUserContext(session.userId);

  return (
    <section>
      <h2 className="text-2xl">Your brand on reports</h2>
      <p className="mt-2 mb-7 text-muted-foreground">Your logo, name and colour go on top of the PDFs and shared links you send to clients.</p>
      {PLAN_LIMITS[user.plan].paidExtras
        ? <BrandForm brand={(await reportBrand(user.id)) ?? {}} />
        : <Button asChild><Link href="/pricing">See plans with this</Link></Button>}
    </section>
  );
}
