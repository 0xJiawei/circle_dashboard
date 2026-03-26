import { fetchHtml } from "../fetch/http";
import type { RawChainMetricRecord, RawSupplyRecord, SourceMeta } from "../types";

interface RwaUsdcParsedData {
  supplySnapshot: RawSupplyRecord | null;
  chainTokenRows: RawChainMetricRecord[];
}

const toNumber = (value: unknown): number | undefined => {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
};

const metricValue = (value: unknown): number | undefined => {
  if (value && typeof value === "object" && "val" in (value as Record<string, unknown>)) {
    return toNumber((value as { val?: unknown }).val);
  }
  return toNumber(value);
};

const buildSource = (sourceUrl: string): SourceMeta => ({
  sourceName: "rwa.xyz",
  sourceType: "third_party",
  sourceTier: "TIER_2_THIRD_PARTY",
  sourceUrl,
  fetchedAt: new Date().toISOString(),
});

const sourceHintFromProtocol = (
  protocolName?: string,
): "official_native" | "bridge" | "unknown" => {
  if (!protocolName) return "unknown";
  const normalized = protocolName.trim().toLowerCase();
  if (normalized === "circle") return "official_native";
  if (
    normalized.includes("bridge") ||
    normalized.includes("gateway") ||
    normalized === "portal" ||
    normalized === "stargate"
  ) {
    return "bridge";
  }
  return "unknown";
};

const parseNextDataJson = (html: string): unknown => {
  const match = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
};

export const parseRwaUsdcStablecoinsPage = async (sourceUrl: string): Promise<RwaUsdcParsedData> => {
  const html = await fetchHtml(sourceUrl);
  const parsed = parseNextDataJson(html) as
    | {
        props?: {
          pageProps?: {
            listQueryResponse?: {
              results?: Array<Record<string, unknown>>;
            };
          };
        };
      }
    | null;

  const results = parsed?.props?.pageProps?.listQueryResponse?.results ?? [];
  const usdcRow = results.find((row) => String(row.slug ?? "").toLowerCase() === "usdc");
  if (!usdcRow) {
    return { supplySnapshot: null, chainTokenRows: [] };
  }

  const source = buildSource(sourceUrl);
  const date = new Date().toISOString().slice(0, 10);

  const circulatingSupply = metricValue(usdcRow.circulating_supply_token);
  const tokenSupply = metricValue(usdcRow.total_supply_token) ?? metricValue(usdcRow.raw_supply);
  const marketCap = metricValue(usdcRow.market_value_dollar) ?? metricValue(usdcRow.circulating_market_value_dollar);
  const minted = metricValue(usdcRow.daily_mints_token);
  const redeemed = metricValue(usdcRow.daily_burns_token);
  const netIssuance =
    typeof minted === "number" && typeof redeemed === "number" ? minted - redeemed : undefined;

  const supplySnapshot: RawSupplyRecord = {
    date,
    circulatingSupply,
    tokenSupply,
    marketCap,
    minted,
    redeemed,
    netIssuance,
    source,
  };

  const tokens = Array.isArray(usdcRow.tokens) ? usdcRow.tokens : [];

  const chainTokenRows: RawChainMetricRecord[] = tokens
    .map((token) => {
      const record = token as Record<string, unknown>;
      const supplyValue =
        metricValue(record.circulating_supply_token) ??
        metricValue(record.total_supply_token) ??
        metricValue(record.raw_supply);

      return {
        date,
        chainRaw: String(record.network_name ?? "unknown"),
        contractAddress: String(record.address ?? ""),
        protocolName: String(record.protocol_name ?? ""),
        sourceHint: sourceHintFromProtocol(String(record.protocol_name ?? "")),
        totalSupply: supplyValue,
        holders: metricValue(record.holding_addresses_count),
        activeAddresses30d: metricValue(record.trailing_30_day_active_addresses_count),
        transferVolume30d: metricValue(record.trailing_30_day_transfer_volume),
        transferCount30d: metricValue(record.trailing_30_day_transfer_count),
        source,
      } satisfies RawChainMetricRecord;
    })
    .filter((row) => Boolean(row.chainRaw) && typeof row.totalSupply === "number");

  return {
    supplySnapshot,
    chainTokenRows,
  };
};
