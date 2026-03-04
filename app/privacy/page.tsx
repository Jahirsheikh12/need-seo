export default function PrivacyPage() {
  return (
    <article className="prose prose-slate max-w-3xl">
      <h1>Privacy Policy</h1>
      <p>Effective date: March 5, 2026.</p>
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
    </article>
  );
}
