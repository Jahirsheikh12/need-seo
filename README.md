# My SEO Platform

Production-focused SEO platform scaffold built with Next.js App Router.

## Implemented Modules

- Page audits with 36 weighted checks that list the exact items to fix
- Projects: whole-site audits, score history, before and after, weekly checks with email alerts on paid plans
- Google searches for a project, from Search Console
- Checks whether AI answers mention a brand (`lib/ai/engine.ts`)
- Bulk scan and compare APIs
- AI Suite API: AEO/GEO/PSEO scores and written fixes. A failed run gives the credit back
- Better Auth sign-up/sign-in flows with session-aware navigation
- Pricing and entitlement layer (mock checkout + Dodo webhook consumer)
- Shareable reports, Markdown and JSON downloads, and a print page for PDFs, with the user's own brand on paid plans
- Utility tool workspace for all planned tool routes
- Security headers and API rate limiting middleware
- Postgres schema and migrations (`/drizzle`)

## Stack

- Next.js 16 + TypeScript
- Better Auth route wiring + UI flows (`/api/auth/[...all]`, `/sign-in`, `/sign-up`)
- Postgres with Drizzle for app data and Better Auth (`/lib/store.ts`, `/lib/db`)
- Dodo webhook handler (`/api/webhooks/dodo`)
- Report files in a private Cloudflare R2 bucket (`lib/files.ts`), run on Cloudflare Workers through OpenNext
- Vercel AI SDK integration with selectable OpenAI/OpenRouter providers (`lib/ai/engine.ts`)

## Local Development

```bash
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000).

## Database

Without `DATABASE_URL`, development and tests run on an in-memory Postgres (PGlite) that resets on restart.

```bash
bun run db:generate   # after changing lib/db/schema.ts, writes a migration to /drizzle
bun run db:migrate    # applies migrations to DATABASE_URL

# run the tests on a real Postgres; its database name must end in _test, and its data is wiped
TEST_DATABASE_URL=postgresql://localhost/my_seo_test bun run test:contracts
```

## Cloudflare

`bun run preview` builds the app and runs it in Cloudflare's runtime on your machine. The build copies the values in your local `.env` files into its output, so deploy only from a checkout without them.

## E2E Tests

```bash
# one-time browser install
npx playwright install chromium

# run Playwright E2E suite
bun run test:e2e
```

E2E configuration runs app server at `http://127.0.0.1:3020` with test-safe internal tokens.

## Environment Variables

Copy `.env.example` values below into your local `.env.local`:

- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- `BETTER_AUTH_SECRET=change-me-in-production`
- `DATABASE_URL=`
- `RESEND_API_KEY=`
- `EMAIL_FROM=`
- `GOOGLE_CLIENT_ID=`
- `GOOGLE_CLIENT_SECRET=`
- `GOOGLE_PAGESPEED_API_KEY=`
- `AI_PROVIDER=openai`
- `AI_MODEL=`
- `OPENAI_API_KEY=`
- `OPENAI_MODEL=`
- `OPENROUTER_API_KEY=`
- `OPENROUTER_MODEL=google/gemma-3-4b-it:free`
- `OPENROUTER_SITE_URL=`
- `OPENROUTER_APP_NAME=`
- `BILLING_MODE=mock`
- `DODO_PAYMENTS_API_KEY=`
- `DODO_PAYMENTS_ENVIRONMENT=test_mode`
- `DODO_PAYMENTS_WEBHOOK_KEY=`
- `DODO_PRO_PRODUCT_ID=`
- `DODO_AI_PRODUCT_ID=`
- `BILLING_RECONCILE_TOKEN=`
- `CRON_SECRET=`
- `OPS_ALERT_WEBHOOK_URL=`
- `OPS_WINDOW_MINUTES=30`
- `OPS_MIN_EVENTS_FOR_ALERT=20`
- `OPS_ERROR_RATE_THRESHOLD=0.05`
- `OPS_QUEUE_BACKLOG_THRESHOLD=50`
- `OPS_FAILED_JOBS_THRESHOLD=10`

For production deploys, use `.env.production.example` as the baseline template.

## Ops Preflight

```bash
# local environment preflight (production target)
bun run ops:preflight

# staging strictness profile
bun run ops:preflight:staging
```

Internal endpoint:

- `GET /api/internal/ops/preflight?target=production`
- Auth: `Authorization: Bearer <BILLING_RECONCILE_TOKEN>` (or `X-Reconcile-Token`)

## Route Coverage

- `/` scanner landing page
- `/results/[scanId]`
- `/dashboard`
- `/projects`, `/projects/[projectId]`
- `/print/[scanId]`
- `/robots.txt`, `/sitemap.xml`
- `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`
- `/pricing`, `/privacy`, `/terms`
- `/settings/account`, `/settings/billing`, `/settings/ai`, `/settings/brand`
- `/share/[token]`
- `/bulk`, `/compare`, `/schema`, `/serp`, `/vitals`, `/robots-txt`, `/open-graph`, `/meta-tags`, `/hreflang`, `/keyword-density`, `/redirects`, `/sitemap-generator`, `/disavow-generator`, `/word-counter`, `/utm-builder`, `/seo-checklist`, `/ai-suite`
- `/settings/ai` has per-user AI provider/model settings that override the env default for authenticated users.

## Important Notes

- Billing checkout uses mock mode by default, and live Dodo checkout when `BILLING_MODE` is not `mock` and Dodo keys are configured.
- AI Suite uses the Vercel AI SDK. Set `AI_PROVIDER=openai` for direct OpenAI usage or `AI_PROVIDER=openrouter` to use OpenRouter models, including free-tier models such as `google/gemma-3-4b-it:free`.
- `/dashboard`, `/projects` and `/settings/*` require a valid Better Auth session.
- All data, sign-ins included, is stored in the Postgres database at `DATABASE_URL`. Production requires it.
- Report downloads are stored in the private R2 bucket bound as `FILES` in `wrangler.jsonc`, and served by the app after it checks who owns them. `bun dev` uses a local copy of the bucket, so it needs no keys.
- Google searches on project pages need `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, the Search Console API enabled, and the `webmasters.readonly` scope on the consent screen. Google must verify the app before the public can connect.
- `OPS_ALERT_WEBHOOK_URL` is optional and is only used by `/api/internal/ops/alerts/cron` to post health alerts to Slack, Discord, PagerDuty, or another webhook receiver.

## Background and timed jobs

- `worker.mjs` is the Cloudflare entry point. It passes web requests to the app, and calls the internal routes for queue messages and schedules.
- A background job starts right away through the `my-seo-jobs` queue. The 5-minute schedule picks up anything the queue missed.
- Every 5 minutes: `/api/internal/jobs/process`, which also starts the weekly site checks that are due. Every 10 minutes: `/api/internal/ops/alerts/cron`. Every 6 hours: `/api/internal/billing/reconcile/cron`.
- Schedules live in `wrangler.jsonc`. The routes need `CRON_SECRET`, which must differ from `BILLING_RECONCILE_TOKEN`.
- `bun dev` runs each job itself, 3 seconds after it is added. `bun run preview` runs the queue.

## Billing Reconciliation Runbook

- Automatic path: `GET /api/internal/billing/reconcile/cron`
- Manual path: `POST /api/internal/billing/reconcile`
- Async worker path: `GET /api/internal/jobs/process`
- Ops telemetry path: `GET /api/internal/ops/rate-limits`
- Ops lifecycle events: `GET /api/internal/ops/events`
- Ops health snapshot: `GET /api/internal/ops/health`
- Ops launch preflight: `GET /api/internal/ops/preflight?target=production`
- Ops alert cron: `GET /api/internal/ops/alerts/cron`

### Required Security Headers

- Cron endpoint accepts:
- `Authorization: Bearer <CRON_SECRET>` or `X-Cron-Secret: <CRON_SECRET>`
- Manual and ops endpoints accept:
- `Authorization: Bearer <BILLING_RECONCILE_TOKEN>` or `X-Reconcile-Token: <BILLING_RECONCILE_TOKEN>`

### Manual Reconcile Examples

```bash
# Reconcile all users (includes provider sync in live billing mode)
curl -X POST "$APP_URL/api/internal/billing/reconcile" \
  -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"refreshProvider":true,"dryRun":false}'

# Dry-run all users (no writes)
curl -X POST "$APP_URL/api/internal/billing/reconcile" \
  -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"refreshProvider":true,"dryRun":true}'

# Reconcile one user without provider refresh
curl -X POST "$APP_URL/api/internal/billing/reconcile" \
  -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"userId":"<user-id>","refreshProvider":false,"dryRun":true}'
```

### Expected Response Codes

- `200`: reconciliation processed successfully
- `401`: missing/invalid token
- `429`: route rate limit triggered (check `Retry-After` and `x-ratelimit-*` headers)
- `503`: required secret env var not configured

## Production Runbook

See full launch and cutover checklist: `docs/PRODUCTION_LAUNCH_RUNBOOK.md`.

### Operational Notes

- In `BILLING_MODE=mock`, provider sync returns zero synced rows by design.
- In `BILLING_MODE=live`, reconciliation attempts Dodo `subscriptions.retrieve(...)` for stored subscription IDs.
- `syncErrors` in response should be monitored; non-empty values indicate provider/API or mapping issues.

## Idempotency Keys (Retry Safety)

- Supported endpoints:
- `POST /api/scan`
- `POST /api/bulk-scan`
- `POST /api/compare`
- `POST /api/ai-suite`
- `POST /api/tools/[slug]`
- Send header `Idempotency-Key: <unique-key>` to safely retry requests without duplicate processing.
- Replay responses include `x-idempotency-status: replayed`.
- Same key with a different payload returns `409` and `x-idempotency-status: conflict`.

## Async Job Orchestration

- `POST /api/scan`, `POST /api/bulk-scan`, `POST /api/compare`, and `POST /api/ai-suite` accept `{"async": true}` in request body.
- Async enqueue responses return `202` with `jobId` and `pollUrl`.
- Poll status at `GET /api/jobs/[jobId]`.
- Worker processing runs through `GET /api/internal/jobs/process` (token protected).
