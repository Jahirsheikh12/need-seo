import type { Metadata } from "next";
import { ShieldArt } from "@/components/seo/art";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <article className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <header>
        <h1 className="text-4xl sm:text-5xl">Privacy Policy</h1>
        <p className="mt-4 text-muted-foreground">Effective 5 March 2026</p>
        <ShieldArt className="mt-10 hidden w-56 lg:block" />
      </header>
      <div className="prose max-w-[65ch] text-lg">
      <p>
        This platform stores scan metadata, generated recommendations, billing events, and account-level usage counters required to operate the service.
      </p>
      <h2>What we store</h2>
      <ul>
        <li>URL scan requests and computed analysis outputs.</li>
        <li>Plan, quota, and billing state.</li>
        <li>Webhook audit logs for operational integrity.</li>
      </ul>
      <h2>What we do not store</h2>
      <ul>
        <li>Private site credentials.</li>
        <li>Any content beyond data needed for generated reports.</li>
      </ul>
      <h2>Contact</h2>
      <p>For privacy requests, use your support channel and include your account identifier.</p>
      </div>
    </article>
  );
}
