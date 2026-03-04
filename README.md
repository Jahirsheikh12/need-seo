# My SEO Platform

Production-focused SEO platform scaffold built with Next.js App Router.

## Implemented Modules

- Single URL SEO audit engine with 27+ checks and weighted scoring
- Bulk scan and compare APIs
- AI Suite API (AEO/GEO/PSEO + fallback model)
- Pricing and entitlement layer (mock checkout + Dodo webhook consumer)
- Shareable reports and export links (R2-ready)
- Utility tool workspace for all planned tool routes
- Security headers and API rate limiting middleware
- Convex schema scaffold for production persistence wiring

## Stack

- Next.js 16 + TypeScript
- Better Auth route wiring (`/api/auth/[...all]`)
- Convex schema scaffold (`/convex/schema.ts`)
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
- `GOOGLE_PAGESPEED_API_KEY=`
- `OPENAI_API_KEY=`
- `BILLING_MODE=mock`
- `DODO_WEBHOOK_SECRET=`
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
- `/pricing`, `/privacy`, `/terms`
- `/settings/account`, `/settings/billing`
- `/share/[token]`
- `/bulk`, `/compare`, `/schema`, `/serp`, `/vitals`, `/robots-txt`, `/open-graph`, `/meta-tags`, `/hreflang`, `/keyword-density`, `/redirects`, `/sitemap-generator`, `/disavow-generator`, `/word-counter`, `/utm-builder`, `/seo-checklist`, `/ai-suite`

## Important Notes

- Billing checkout uses mock mode unless you wire Dodo live checkout endpoint details.
- Better Auth and Convex are scaffolded; persistence migration from in-memory store to Convex is the next production step.
- Report/share/export storage is in-memory by default and upgrades automatically to R2 when env vars are set.
