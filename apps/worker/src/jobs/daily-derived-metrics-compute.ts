import {
  getUsdcChainSeries,
  getUsdcSupplySeries,
  upsertDerivedScoresDaily,
} from "@circle-monitor/db";
import {
  networkDiversificationIndex,
  nativeRatio,
  supplyToUsageConversion,
} from "@circle-monitor/analytics";
import { reportSourceStatus } from "../lib/source-status";

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

export const dailyDerivedMetricsCompute = async () => {
  try {
    const [chainRows, supplyRows] = await Promise.all([getUsdcChainSeries("30D"), getUsdcSupplySeries("30D")]);

    const latestDate = chainRows.at(-1)?.date ?? supplyRows.at(-1)?.date;
    if (!latestDate) return { records: 0 };

    const latestChainRows = chainRows.filter((row) => row.date === latestDate);

    const nativeSupplySum = latestChainRows.reduce((sum, row) => sum + (toNumber(row.nativeSupply) ?? 0), 0);
    const totalSupplySum = latestChainRows.reduce((sum, row) => sum + (toNumber(row.totalSupply) ?? 0), 0);
    const chainShares = latestChainRows
      .map((row) => toNumber(row.chainSharePct))
      .filter((value): value is number => typeof value === "number")
      .map((value) => value / 100);

    const latestSupply = supplyRows.at(-1);
    const previousSupply = supplyRows.at(-2);

    const netIssuanceGrowth = (() => {
      const current = toNumber(latestSupply?.netIssuance);
      const previous = toNumber(previousSupply?.netIssuance);
      if (current === null || previous === null || previous === 0) return 0;
      return (current - previous) / Math.abs(previous);
    })();

    const usageGrowthProxy = (() => {
      const current = latestChainRows.reduce((sum, row) => sum + (toNumber(row.transferVolume30d) ?? 0), 0);
      const previousRows = chainRows.filter((row) => row.date === (previousSupply?.date ?? ""));
      const previous = previousRows.reduce((sum, row) => sum + (toNumber(row.transferVolume30d) ?? 0), 0);
      if (previous === 0) return 0;
      return (current - previous) / Math.abs(previous);
    })();

    const activeAddressGrowthProxy = (() => {
      const current = latestChainRows.reduce((sum, row) => sum + (toNumber(row.activeAddresses30d) ?? 0), 0);
      const previousRows = chainRows.filter((row) => row.date === (previousSupply?.date ?? ""));
      const previous = previousRows.reduce((sum, row) => sum + (toNumber(row.activeAddresses30d) ?? 0), 0);
      if (previous === 0) return 0;
      return (current - previous) / Math.abs(previous);
    })();

    await upsertDerivedScoresDaily([
      {
        date: latestDate,
        nativeRatio: nativeRatio(nativeSupplySum, totalSupplySum)?.toString(),
        diversificationIndex: networkDiversificationIndex(chainShares)?.toString(),
        supplyToUsageConversion: supplyToUsageConversion({
          netIssuanceGrowth,
          transferVolumeGrowth: usageGrowthProxy,
          activeAddressGrowth: activeAddressGrowthProxy,
        })?.toString(),
      },
    ]);

    await reportSourceStatus({
      sourceName: "Derived analytics layer",
      sourceType: "derived",
      endpointOrPage: "internal://daily-derived-metrics-compute",
      updateFrequency: "daily",
      reliabilityTier: "TIER_3_DERIVED",
      status: "success",
    });

    return { records: 1 };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await reportSourceStatus({
      sourceName: "Derived analytics layer",
      sourceType: "derived",
      endpointOrPage: "internal://daily-derived-metrics-compute",
      updateFrequency: "daily",
      reliabilityTier: "TIER_3_DERIVED",
      status: "failed",
      error: message,
    });
    throw error;
  }
};
