import type { Metadata } from "next";
import { AgreementArt } from "@/components/seo/art";

export const metadata: Metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <article className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <header>
        <h1 className="text-4xl sm:text-5xl">Terms of Service</h1>
        <p className="mt-4 text-muted-foreground">Effective 5 March 2026</p>
        <AgreementArt className="mt-10 hidden w-56 lg:block" />
      </header>
      <div className="prose max-w-[65ch] text-lg">
      <p>
        This software provides automated SEO and AI-visibility recommendations. Scores and suggestions are advisory and do not guarantee ranking outcomes.
      </p>
      <h2>Usage</h2>
      <ul>
        <li>Do not scan systems you do not have permission to analyze.</li>
        <li>Respect API limits and fair use policies.</li>
      </ul>
      <h2>Billing</h2>
      <ul>
        <li>Paid entitlements are controlled by your billing provider status.</li>
        <li>Feature access may change if payment is canceled or fails.</li>
      </ul>
      <h2>Liability</h2>
      <p>The service is provided as-is without warranties.</p>
      </div>
    </article>
  );
}
