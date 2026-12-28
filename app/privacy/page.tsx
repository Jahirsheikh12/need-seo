import { ShieldArt } from "@/components/seo/art";

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl pt-14 sm:pt-20">
      <header className="flex flex-col-reverse gap-8 border-b pb-10 sm:flex-row sm:items-center sm:justify-between">
        <div className="m-rise">
          <h1 className="text-4xl font-bold sm:text-5xl">Privacy Policy</h1>
          <p className="mt-4 text-muted-foreground">Effective date: March 5, 2026.</p>
        </div>
        <ShieldArt className="w-52 shrink-0" />
      </header>
      <div className="prose pt-10">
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
