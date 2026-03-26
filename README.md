# Circle Monitor

Circle Monitor is a desktop-first analytics terminal for:
- Circle company fundamentals
- USDC network intelligence

## Workspace

- `apps/web`: Next.js dashboard
- `apps/worker`: ingestion/normalization/derived metric jobs
- `packages/ui`: shared UI components
- `packages/db`: Drizzle schema + repositories
- `packages/parsers`: source parsers and normalization helpers
- `packages/analytics`: derived metric formulas and insight templates

## Quick Start

```bash
pnpm install
pnpm dev:web
```

## Local Data Bootstrap

1) Create environment config:

```bash
cp .env.example .env
```

2) Ensure PostgreSQL is running and `DATABASE_URL` points to it.

3) Push schema:

```bash
pnpm db:push
```

4) Run ingestion jobs (real sources, no fake fallback):

```bash
pnpm ingest:contracts
pnpm ingest:supply
pnpm ingest:chains
pnpm ingest:company
pnpm ingest:derived
```

Or run all jobs in sequence:

```bash
pnpm ingest:all
```

5) Start dashboard:

```bash
pnpm dev:web
```

## Quick Health Checks

Before ingestion, run:

```bash
pnpm db:check
pnpm probe:sources
```

- `db:check` verifies PostgreSQL connectivity from this workspace.
- `probe:sources` verifies fetch/parsing against Circle/rwa/SEC endpoints without writing to DB.

If `db:check` fails, pages will remain empty because data cannot be persisted.

## Ingestion Commands

- `pnpm ingest:contracts`: sync official Circle USDC contract registry
- `pnpm ingest:supply`: sync USDC supply snapshot (Circle + rwa.xyz merge)
- `pnpm ingest:chains`: sync chain-level native/bridged metrics (optionally enrich activity fields from Dune)
- `pnpm ingest:company`: sync latest Circle quarterly fundamentals (Circle IR parser + SEC fallback with PDF parsing)
- `pnpm ingest:derived`: compute derived daily scores
- `pnpm ingest:all`: run all jobs in worker order

Parser validation logs are appended to:

`apps/worker/logs/parser-validation.log`

## Vercel Deployment Notes

Recommended production split:

- `apps/web` on Vercel (read-only dashboard + API endpoints)
- ingestion worker off-Vercel (GitHub Actions / Railway / Render / Fly.io)
- managed PostgreSQL (Neon/Supabase/RDS)

Why this split:

- Vercel functions are request-driven and time-limited.
- Reliable scraping/parsing and retries are better handled in a background runner.

Environment variables to set in Vercel:

- `DATABASE_URL`
- `DATABASE_SSL=require` (recommended for managed PostgreSQL)
- `POSTGRES_MAX_CONNECTIONS` (start with `5`)
- `SEC_USER_AGENT` (recommended for SEC endpoints)
- optional Dune enrichment in worker runtime:
- `DUNE_API_KEY`
- `DUNE_USDC_CHAIN_METRICS_QUERY_ID`
- optional historical backfill queries:
- `DUNE_USDC_SUPPLY_QUERY_ID`
- `DUNE_USDC_CHAIN_DAILY_QUERY_ID`
- detailed checklist: `docs/vercel-deployment.md`
- Dune query-id guide: `docs/dune-queries.md`

## Suggested Production Schedule

- `contract_registry_sync`: daily
- `daily_supply_sync`: daily
- `daily_chain_metrics_sync`: daily
- `daily_derived_metrics_compute`: daily (after supply/chains)
- `quarterly_company_sync`: daily check is fine; new data only appears quarterly

## Data Source Responsibility Matrix

Can be fetched automatically (current pipeline):
- Circle contract registry page (official native USDC addresses)
- Circle transparency page (circulating/mint/redeem snapshot)
- rwa.xyz stablecoins page (token supply + chain-level network rows)
- SEC submissions + filing documents (HTML/PDF parsing fallback for company quarterlies)

Needs your manual input/ownership:
- Dune query design and ownership (`DUNE_USDC_CHAIN_METRICS_QUERY_ID`)
- Dune API key management and rotation (`DUNE_API_KEY`)
- SEC-compliant identity string (`SEC_USER_AGENT`, preferably with your org contact)
- Manual review for quarterlies when required line items are not published in a machine-parseable form
