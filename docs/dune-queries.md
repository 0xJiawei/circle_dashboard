# Dune Query ID Setup

`DUNE_USDC_CHAIN_METRICS_QUERY_ID` and related IDs come from the numeric query id in a Dune URL:

- Query URL example: `https://dune.com/queries/5708351`
- Query id = `5708351`

## Required Environment Variables

- `DUNE_API_KEY`
- `DUNE_USDC_CHAIN_METRICS_QUERY_ID` (chain activity overlay)
- `DUNE_USDC_SUPPLY_QUERY_ID` (optional historical supply backfill)
- `DUNE_USDC_CHAIN_DAILY_QUERY_ID` (optional historical chain backfill)

## Output Columns (Flexible Aliases Supported)

The parsers accept multiple aliases, but these canonical names are recommended.

### Chain metrics overlay query

- `date`
- `chain`
- `active_addresses_30d`
- `transfer_volume_30d`
- `transfer_count_30d`

### Supply history query

- `date`
- `circulating_supply`
- `token_supply` (optional)
- `market_cap` (optional)
- `minted` (optional)
- `redeemed` (optional)
- `net_issuance` (optional)

### Chain daily history query

- `date`
- `chain`
- `native_supply` (optional)
- `bridged_supply` (optional)
- `total_supply`
- `holders` (optional)
- `active_addresses_30d` (optional)
- `transfer_volume_30d` (optional)
- `transfer_count_30d` (optional)
