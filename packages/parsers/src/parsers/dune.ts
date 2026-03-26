import { fetchJson } from "../fetch/http";
import { normalizeChainName } from "../normalization/chain";

interface DuneQueryResultsResponse {
  result?: {
    rows?: Array<Record<string, unknown>>;
  };
}

export interface DuneChainMetricsRow {
  date: string;
  chain: string;
  activeAddresses30d?: number;
  transferVolume30d?: number;
  transferCount30d?: number;
}

export interface DuneSupplyDailyRow {
  date: string;
  circulatingSupply?: number;
  tokenSupply?: number;
  marketCap?: number;
  minted?: number;
  redeemed?: number;
  netIssuance?: number;
}

export interface DuneChainDailyRow {
  date: string;
  chain: string;
  nativeSupply?: number;
  bridgedSupply?: number;
  totalSupply?: number;
  holders?: number;
  activeAddresses30d?: number;
  transferVolume30d?: number;
  transferCount30d?: number;
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

const toDateString = (value: unknown): string | undefined => {
  if (typeof value === "string") {
    const raw = value.trim();
    if (!raw) return undefined;
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return undefined;
};

const pick = (row: Record<string, unknown>, keys: string[]): unknown => {
  for (const key of keys) {
    if (key in row && row[key] !== null && row[key] !== undefined) return row[key];
  }
  return undefined;
};

export const parseDuneUsdcChainMetrics = async (
  queryId: string,
  apiKey: string,
): Promise<DuneChainMetricsRow[]> => {
  const endpoint = `https://api.dune.com/api/v1/query/${queryId}/results`;
  const payload = await fetchJson<DuneQueryResultsResponse>(endpoint, {
    headers: {
      "x-dune-api-key": apiKey,
      accept: "application/json",
    },
    timeoutMs: 20000,
  });

  const rows = payload.result?.rows ?? [];
  const normalized: DuneChainMetricsRow[] = [];
  for (const row of rows) {
      const chainRaw = String(pick(row, ["chain", "blockchain", "network", "chain_name"]) ?? "").trim();
      if (!chainRaw) continue;

      const date = toDateString(pick(row, ["date", "day", "dt"])) ?? new Date().toISOString().slice(0, 10);
      const activeAddresses30d = toNumber(
        pick(row, [
          "active_addresses_30d",
          "active_addresses",
          "active_wallets_30d",
          "users_30d",
        ]),
      );
      const transferVolume30d = toNumber(
        pick(row, [
          "transfer_volume_30d",
          "volume_30d",
          "transfer_volume",
          "volume_usd_30d",
        ]),
      );
      const transferCount30d = toNumber(
        pick(row, [
          "transfer_count_30d",
          "tx_count_30d",
          "transfer_count",
          "transactions_30d",
        ]),
      );

      normalized.push({
        date,
        chain: normalizeChainName(chainRaw),
        activeAddresses30d,
        transferVolume30d,
        transferCount30d,
      });
  }
  return normalized;
};

const fetchDuneRows = async (
  queryId: string,
  apiKey: string,
): Promise<Array<Record<string, unknown>>> => {
  const endpoint = `https://api.dune.com/api/v1/query/${queryId}/results`;
  const payload = await fetchJson<DuneQueryResultsResponse>(endpoint, {
    headers: {
      "x-dune-api-key": apiKey,
      accept: "application/json",
    },
    timeoutMs: 20000,
  });
  return payload.result?.rows ?? [];
};

export const parseDuneUsdcSupplyDaily = async (
  queryId: string,
  apiKey: string,
): Promise<DuneSupplyDailyRow[]> => {
  const rows = await fetchDuneRows(queryId, apiKey);
  const normalized: DuneSupplyDailyRow[] = [];

  for (const row of rows) {
    const date = toDateString(pick(row, ["date", "day", "dt"]));
    if (!date) continue;

    const circulatingSupply = toNumber(
      pick(row, [
        "circulating_supply",
        "circulating_supply_token",
        "usdc_circulating_supply",
      ]),
    );
    const tokenSupply = toNumber(
      pick(row, [
        "token_supply",
        "total_supply",
        "total_supply_token",
        "usdc_total_supply",
      ]),
    );
    const marketCap = toNumber(
      pick(row, ["market_cap", "market_value_dollar", "usdc_market_cap"]),
    );
    const minted = toNumber(pick(row, ["minted", "daily_mints", "daily_mints_token"]));
    const redeemed = toNumber(pick(row, ["redeemed", "daily_burns", "daily_burns_token"]));
    const netIssuance =
      toNumber(pick(row, ["net_issuance", "net_mint_burn"])) ??
      (typeof minted === "number" && typeof redeemed === "number" ? minted - redeemed : undefined);

    if (
      circulatingSupply === undefined &&
      tokenSupply === undefined &&
      marketCap === undefined &&
      minted === undefined &&
      redeemed === undefined &&
      netIssuance === undefined
    ) {
      continue;
    }

    normalized.push({
      date,
      circulatingSupply,
      tokenSupply,
      marketCap,
      minted,
      redeemed,
      netIssuance,
    });
  }

  return normalized.sort((a, b) => a.date.localeCompare(b.date));
};

export const parseDuneUsdcChainDaily = async (
  queryId: string,
  apiKey: string,
): Promise<DuneChainDailyRow[]> => {
  const rows = await fetchDuneRows(queryId, apiKey);
  const normalized: DuneChainDailyRow[] = [];

  for (const row of rows) {
    const chainRaw = String(pick(row, ["chain", "blockchain", "network", "chain_name"]) ?? "").trim();
    if (!chainRaw) continue;

    const date = toDateString(pick(row, ["date", "day", "dt"]));
    if (!date) continue;

    const nativeSupply = toNumber(
      pick(row, ["native_supply", "native_supply_token", "usdc_native_supply"]),
    );
    const bridgedSupply = toNumber(
      pick(row, ["bridged_supply", "bridged_supply_token", "usdc_bridged_supply"]),
    );
    const totalSupply =
      toNumber(pick(row, ["total_supply", "circulating_supply", "total_supply_token"])) ??
      (typeof nativeSupply === "number" || typeof bridgedSupply === "number"
        ? (nativeSupply ?? 0) + (bridgedSupply ?? 0)
        : undefined);
    const holders = toNumber(pick(row, ["holders", "holding_addresses_count"]));
    const activeAddresses30d = toNumber(
      pick(row, ["active_addresses_30d", "trailing_30_day_active_addresses_count"]),
    );
    const transferVolume30d = toNumber(
      pick(row, ["transfer_volume_30d", "trailing_30_day_transfer_volume"]),
    );
    const transferCount30d = toNumber(
      pick(row, ["transfer_count_30d", "trailing_30_day_transfer_count"]),
    );

    if (
      nativeSupply === undefined &&
      bridgedSupply === undefined &&
      totalSupply === undefined &&
      holders === undefined &&
      activeAddresses30d === undefined &&
      transferVolume30d === undefined &&
      transferCount30d === undefined
    ) {
      continue;
    }

    normalized.push({
      date,
      chain: normalizeChainName(chainRaw),
      nativeSupply,
      bridgedSupply,
      totalSupply,
      holders,
      activeAddresses30d,
      transferVolume30d,
      transferCount30d,
    });
  }

  return normalized.sort((a, b) => a.date.localeCompare(b.date));
};
