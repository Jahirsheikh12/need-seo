import { AgreementArt } from "@/components/seo/art";

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl pt-14 sm:pt-20">
      <header className="flex flex-col-reverse gap-8 border-b pb-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="m-rise">
          <h1 className="text-4xl font-bold sm:text-5xl">Terms of Service</h1>
          <p className="mt-4 text-muted-foreground">Effective date: March 5, 2026.</p>
        </div>
        <AgreementArt className="w-52 shrink-0" />
      </header>
      <div className="prose pt-10">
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
