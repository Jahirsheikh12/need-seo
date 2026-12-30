# Production Launch Runbook

## 1. Set up a version (staging or production)

Each version has its own database, bucket, queue and keys. Replace `staging` with `production` for the live one.

1. Create the Cloudflare resources. Download links last 1 day, so files go after 2:
```bash
bunx wrangler r2 bucket create my-seo-files-staging
bunx wrangler r2 bucket lifecycle add my-seo-files-staging old-exports exports/ --expire-days 2
bunx wrangler queues create my-seo-jobs-staging
```
2. Create a GitHub environment called `staging` with the variable `APP_URL` (the full https address).
3. Add its secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, and the app settings from `.env.example` that have a value. `NEXT_PUBLIC_APP_URL`, `BILLING_MODE` and `DODO_PAYMENTS_ENVIRONMENT` are set for you.
4. Staging also needs `STAGING_PASSWORD`. Visitors sign in to the test version with the name `staging` and this password.
5. `CRON_SECRET` and `BILLING_RECONCILE_TOKEN` must be different random values, and `BETTER_AUTH_SECRET` a random one of 32 or more characters. Never reuse staging's in production.
6. Limit the `production` environment to the `main` branch, with yourself as required reviewer.
7. For Google searches on project pages, enable the Search Console API in the Google Cloud project and add the `webmasters.readonly` scope to its consent screen. Until Google verifies the app, only the test users you list can connect.

Staging deploys after every merge to `main` that passes its checks, once the repository variable `STAGING_READY` is `true`. Production deploys only from the Deploy workflow's "Run workflow" button.

## 2. Preflight Gates

1. Run local preflight check:
```bash
bun run ops:preflight
```
2. Run protected internal preflight endpoint in deployed environment:
```bash
curl -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  "$APP_URL/api/internal/ops/preflight?target=production"
```
3. Do not proceed while `snapshot.ok` is `false`.

## 3. Live Billing Cutover

1. Verify live billing config:
  - `DODO_PAYMENTS_API_KEY`
  - `DODO_PAYMENTS_WEBHOOK_KEY`
  - `DODO_PRO_PRODUCT_ID`
  - `DODO_AI_PRODUCT_ID`
2. Configure Dodo webhook URL:
  - `POST $APP_URL/api/webhooks/dodo`
3. Run a user-level dry-run reconciliation:
```bash
curl -X POST "$APP_URL/api/internal/billing/reconcile" \
  -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"userId":"<user-id>","dryRun":true,"refreshProvider":true}'
```
4. Execute full dry-run reconciliation:
```bash
curl -X POST "$APP_URL/api/internal/billing/reconcile" \
  -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"dryRun":true,"refreshProvider":true}'
```
5. If dry-run output looks correct, run real reconciliation:
```bash
curl -X POST "$APP_URL/api/internal/billing/reconcile" \
  -H "Authorization: Bearer $BILLING_RECONCILE_TOKEN" \
  -H "Content-Type: application/json" \
  --data '{"dryRun":false,"refreshProvider":true}'
```

## 4. Deploy and Verify

1. Run the Deploy workflow for `production`.
2. Validate key routes:
  - `/`
  - `/pricing`
  - `/dashboard` (authenticated)
  - `/results/<scanId>`
3. Validate internal ops endpoints:
  - `/api/internal/ops/health`
  - `/api/internal/ops/preflight?target=production`
4. Validate cron endpoints with `CRON_SECRET` auth.

## 5. Post-deploy Smoke Tests

1. Run one real scan and confirm results render.
2. Generate one report share link, one download and one PDF.
3. Add a project and confirm its site audit finishes. Write fixes with AI on one report.
4. Complete one live checkout flow and confirm entitlement update via webhook.
5. Confirm no critical alerts from `/api/internal/ops/alerts/cron`.

## 6. Rollback Triggers

Rollback immediately if any of these occur:

1. Webhook processing failures above baseline.
2. Reconciliation endpoint returns misconfiguration errors in live mode.
3. Checkout flow fails to produce a valid `checkoutUrl`.
4. Preflight reports production blockers after deployment.
