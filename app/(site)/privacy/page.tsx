import type { Metadata } from "next";
import { ShieldArt } from "@/components/seo/art";

export const metadata: Metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <article className="grid gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <header>
        <h1 className="text-4xl sm:text-5xl">Privacy Policy</h1>
        <p className="mt-4 text-muted-foreground">Effective 30 December 2026</p>
        <ShieldArt className="mt-10 hidden w-56 lg:block" />
      </header>
      <div className="prose max-w-[65ch] text-lg">
      <p>
        This platform stores scan metadata, generated recommendations, billing events, and account-level usage counters required to operate the service.
      </p>
      <h2>What we store</h2>
      <ul>
        <li>Your name and email address. If you use Google sign-in, Google gives us these and your profile picture.</li>
        <li>URL scan requests and computed analysis outputs.</li>
        <li>Your projects, their audits, and the AI answers you asked for.</li>
        <li>Your brand name, colour and logo, if you add them.</li>
        <li>Google&apos;s keys to your Search Console, encrypted, if you connect it.</li>
        <li>Plan, quota, and billing state.</li>
        <li>Webhook audit logs for operational integrity.</li>
      </ul>
      <h2>Who helps us run it</h2>
      <ul>
        <li>Resend delivers account emails, such as password resets and weekly check alerts, to your address.</li>
        <li>Google signs you in, only if you choose it.</li>
        <li>OpenAI or OpenRouter reads the public text of a page, and the questions you type, when you use an AI tool.</li>
      </ul>
      <h2>Google Search Console</h2>
      <p>If you connect it, we read clicks, impressions, positions and searches for your own sites, show them to you, and don&apos;t save them. We can&apos;t change anything. We never sell this data, use it for advertising or send it to an AI model. You can remove our access at any time at myaccount.google.com/permissions.</p>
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
