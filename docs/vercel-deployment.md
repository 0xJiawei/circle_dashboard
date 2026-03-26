# Circle Monitor Vercel Deployment Guide

## Recommended Architecture

- Deploy `apps/web` to Vercel (Next.js frontend + server components).
- Run ingestion jobs outside Vercel on a scheduler (GitHub Actions in `.github/workflows/ingest.yml`).
- Use managed PostgreSQL (Neon / Supabase / RDS).

This keeps scraping and retries reliable, and avoids serverless timeout constraints for long-running ingestion.

## Vercel Project Setup

1. Import this repository in Vercel.
2. Set **Root Directory** to `apps/web`.
3. Keep framework preset as **Next.js**.
4. Build command: `pnpm --filter @circle-monitor/web build`
5. Install command: `pnpm install`

## Required Environment Variables (Vercel)

- `DATABASE_URL`
- `DATABASE_SSL=require`
- `POSTGRES_MAX_CONNECTIONS=5`
- `SEC_USER_AGENT` (SEC strongly recommends a descriptive user-agent)

## Data Ingestion Scheduler (GitHub Actions)

The workflow file:

- `.github/workflows/ingest.yml`

Required GitHub repository secrets:

- `DATABASE_URL`
- `DATABASE_SSL` (`require`)
- `SEC_USER_AGENT`
- `DUNE_API_KEY` (optional, only if enabling Dune enrichment)
- `DUNE_USDC_CHAIN_METRICS_QUERY_ID` (optional)

The workflow runs daily and can be manually triggered via `workflow_dispatch`.

## First Production Bring-Up

1. Push schema once:
   - run workflow manually or execute `pnpm db:push` from a trusted environment.
2. Run ingestion workflow manually once.
3. Verify `source_registry` statuses and row counts in:
   - `usdc_supply_daily`
   - `usdc_chain_metrics_daily`
   - `company_quarterly_financials`
4. Open Vercel deployment and verify:
   - `/overview`
   - `/company/revenue`
   - `/company/costs`
   - `/usdc/supply`
   - `/usdc/chains`
   - `/methodology`
