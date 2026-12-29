# Production Launch Runbook

## 1. Pre-deploy Configuration

1. Copy `.env.production.example` to your production environment variable manager.
2. Ensure `BILLING_MODE=live` and `DODO_PAYMENTS_ENVIRONMENT=live_mode`.
3. Confirm `CRON_SECRET` and `BILLING_RECONCILE_TOKEN` are different values.
4. Create the private `my-seo-files` R2 bucket, with a lifecycle rule that deletes `exports/` files after 2 days (download links last 1 day).
5. Set `NEXT_PUBLIC_APP_URL` to your HTTPS production domain.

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

1. Deploy to Cloudflare production.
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
2. Generate one report share link and one export artifact.
3. Complete one live checkout flow and confirm entitlement update via webhook.
4. Confirm no critical alerts from `/api/internal/ops/alerts/cron`.

## 6. Rollback Triggers

Rollback immediately if any of these occur:

1. Webhook processing failures above baseline.
2. Reconciliation endpoint returns misconfiguration errors in live mode.
3. Checkout flow fails to produce a valid `checkoutUrl`.
4. Preflight reports production blockers after deployment.
