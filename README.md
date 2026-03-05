# My SEO Platform

Production-focused SEO platform scaffold built with Next.js App Router.

## Implemented Modules

- Single URL SEO audit engine with 27+ checks and weighted scoring
- Bulk scan and compare APIs
- AI Suite API (AEO/GEO/PSEO + fallback model)
- Better Auth sign-up/sign-in flows with session-aware navigation
- Pricing and entitlement layer (mock checkout + Dodo webhook consumer)
- Shareable reports and export links (R2-ready)
- Utility tool workspace for all planned tool routes
- Security headers and API rate limiting middleware
- Convex schema scaffold for production persistence wiring

## Stack

- Next.js 16 + TypeScript
- Better Auth route wiring + UI flows (`/api/auth/[...all]`, `/sign-in`, `/sign-up`)
- Convex-backed persistence with fallback store (`/lib/store.ts`, `/convex/*.ts`)
- Better Auth persistent adapter over Convex (`/lib/auth-convex-adapter.ts`, `/convex/authRecords.ts`)
- Dodo webhook handler (`/api/webhooks/dodo`)
- Cloudflare R2 adapter (`lib/storage/r2.ts`)
- OpenAI Responses API integration (`lib/ai/engine.ts`)

## Local Development

```bash
bun install
bun dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Variables

Copy `.env.example` values below into your local `.env.local`:

- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- `BETTER_AUTH_SECRET=change-me-in-production`
- `NEXT_PUBLIC_CONVEX_URL=`
- `CONVEX_URL=`
- `CONVEX_ADMIN_KEY=`
- `GOOGLE_PAGESPEED_API_KEY=`
- `OPENAI_API_KEY=`
- `BILLING_MODE=mock`
- `DODO_PAYMENTS_API_KEY=`
- `DODO_PAYMENTS_ENVIRONMENT=test_mode`
- `DODO_PAYMENTS_WEBHOOK_KEY=`
- `DODO_PRO_PRODUCT_ID=`
- `DODO_AI_PRODUCT_ID=`
- `R2_ACCOUNT_ID=`
- `R2_ACCESS_KEY_ID=`
- `R2_SECRET_ACCESS_KEY=`
- `R2_BUCKET=`
- `R2_REGION=auto`
- `R2_PUBLIC_BASE_URL=`

## Route Coverage

- `/` scanner landing page
- `/results/[scanId]`
- `/dashboard`
- `/sign-in`, `/sign-up`
- `/pricing`, `/privacy`, `/terms`
- `/settings/account`, `/settings/billing`
- `/share/[token]`
- `/bulk`, `/compare`, `/schema`, `/serp`, `/vitals`, `/robots-txt`, `/open-graph`, `/meta-tags`, `/hreflang`, `/keyword-density`, `/redirects`, `/sitemap-generator`, `/disavow-generator`, `/word-counter`, `/utm-builder`, `/seo-checklist`, `/ai-suite`

## Important Notes

- Billing checkout uses mock mode by default, and live Dodo checkout when `BILLING_MODE` is not `mock` and Dodo keys are configured.
- `/dashboard` and `/settings/*` require a valid Better Auth session.
- Auth users/sessions/accounts/verifications persist in Convex when `CONVEX_URL` (or `NEXT_PUBLIC_CONVEX_URL`) is configured; otherwise Better Auth falls back to in-memory mode.
- Persistence automatically uses Convex when `CONVEX_URL` or `NEXT_PUBLIC_CONVEX_URL` is set.
- Report/share/export storage is in-memory by default and upgrades automatically to R2 when env vars are set.
