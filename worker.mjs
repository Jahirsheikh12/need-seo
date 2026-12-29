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

const worker = {
  fetch: app.fetch,
  scheduled: (event, env, ctx) => call(SCHEDULES[event.cron], env, ctx),
  // One message per batch, so an error retries only that job
  async queue(batch, env, ctx) {
    for (const { body } of batch.messages) {
      await call(`/api/internal/jobs/process?job=${encodeURIComponent(body.jobId)}`, env, ctx);
    }
  },
};

export default worker;
