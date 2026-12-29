import app from "./.open-next/worker.js";

const SCHEDULES = {
  "*/5 * * * *": "/api/internal/jobs/process",
  "*/10 * * * *": "/api/internal/ops/alerts/cron",
  "0 */6 * * *": "/api/internal/billing/reconcile/cron",
};

/** Calls one of the app's internal routes from inside the Worker. */
async function call(path, env, ctx) {
  const request = new Request(new URL(path, env.NEXT_PUBLIC_APP_URL), {
    headers: { authorization: `Bearer ${env.CRON_SECRET}` },
  });
  const response = await app.fetch(request, env, ctx);
  const body = await response.text();
  if (!response.ok) throw new Error(`${path} answered ${response.status}: ${body.slice(0, 500)}`);
}

/** The test version sits behind a password. These routes check their own keys or signatures. */
function locked(request, env) {
  if (!env.STAGING_PASSWORD) return false;
  if (/^\/api\/(internal|webhooks)\//.test(new URL(request.url).pathname)) return false;
  return request.headers.get("authorization") !== `Basic ${btoa(`staging:${env.STAGING_PASSWORD}`)}`;
}

const worker = {
  fetch(request, env, ctx) {
    if (locked(request, env)) {
      return new Response("This is a private test version.", {
        status: 401,
        headers: { "www-authenticate": 'Basic realm="Test version"', "x-robots-tag": "noindex" },
      });
    }
    return app.fetch(request, env, ctx);
  },
  scheduled: (event, env, ctx) => call(SCHEDULES[event.cron], env, ctx),
  // One message per batch, so an error retries only that job
  async queue(batch, env, ctx) {
    for (const { body } of batch.messages) {
      await call(`/api/internal/jobs/process?job=${encodeURIComponent(body.jobId)}`, env, ctx);
    }
  },
};

export default worker;
