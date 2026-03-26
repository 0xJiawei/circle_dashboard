import {
  getChainRegistryRecords,
  upsertUsdcChainMetricsDaily,
} from "@circle-monitor/db";
import {
  classifyNativeVsBridged,
  parseDuneUsdcChainDaily,
  parseDuneUsdcChainMetrics,
  parseRwaUsdcStablecoinsPage,
} from "@circle-monitor/parsers";
import { writeParserValidationLog } from "../lib/parser-validation-log";
import { reportSourceStatus } from "../lib/source-status";

const RWA_STABLECOINS_URL = process.env.RWA_STABLECOINS_URL ?? "https://app.rwa.xyz/stablecoins";
const DUNE_QUERY_ID = process.env.DUNE_USDC_CHAIN_METRICS_QUERY_ID;
const DUNE_CHAIN_DAILY_QUERY_ID =
  process.env.DUNE_USDC_CHAIN_DAILY_QUERY_ID ?? process.env.DUNE_USDC_CHAIN_METRICS_QUERY_ID;
const DUNE_API_KEY = process.env.DUNE_API_KEY;

interface ChainAccumulator {
  date: string;
  chain: string;
  nativeSupply: number;
  bridgedSupply: number;
  totalSupply: number;
  holders: number;
  activeAddresses30d: number;
  transferVolume30d: number;
  transferCount30d: number;
  unknownClassifications: number;
}

export const dailyChainMetricsSync = async () => {
  try {
    const [{ chainTokenRows }, registryRows] = await Promise.all([
      parseRwaUsdcStablecoinsPage(RWA_STABLECOINS_URL),
      getChainRegistryRecords(),
    ]);

    if (!chainTokenRows.length) {
      await reportSourceStatus({
        sourceName: "rwa.xyz",
        sourceType: "third_party",
        endpointOrPage: RWA_STABLECOINS_URL,
        updateFrequency: "daily",
        reliabilityTier: "TIER_2_THIRD_PARTY",
        status: "manual_required",
        error: "No USDC chain token rows were parsed from rwa stablecoins payload.",
      });

      await writeParserValidationLog({
        job: "daily_chain_metrics_sync",
        source: "rwa.xyz",
        level: "warn",
        message: "No chain token rows parsed.",
      });

      return { records: 0, note: "manual_required" };
    }

    const byChain = new Map<string, ChainAccumulator>();

    for (const row of chainTokenRows) {
      const classification = classifyNativeVsBridged(
        {
          chain: row.chainRaw,
          contractAddress: row.contractAddress,
          sourceHint: row.sourceHint,
        },
        registryRows.map((registry) => ({
          chain: registry.chain,
          officialNative: registry.officialNative,
          contractAddress: registry.contractAddress ?? undefined,
          launchDate: registry.launchDate ? String(registry.launchDate) : undefined,
          standard: registry.standard ?? undefined,
          cctpSupported: registry.cctpSupported ?? undefined,
          sourceUrl: registry.sourceUrl ?? undefined,
        })),
      );

      const chainKey = classification.normalizedChain;
      const current =
        byChain.get(chainKey) ??
        ({
          date: row.date,
          chain: chainKey,
          nativeSupply: 0,
          bridgedSupply: 0,
          totalSupply: 0,
          holders: 0,
          activeAddresses30d: 0,
          transferVolume30d: 0,
          transferCount30d: 0,
          unknownClassifications: 0,
        } satisfies ChainAccumulator);

      const supply = row.totalSupply ?? 0;
      current.totalSupply += supply;
      current.holders += row.holders ?? 0;
      current.activeAddresses30d += row.activeAddresses30d ?? 0;
      current.transferVolume30d += row.transferVolume30d ?? 0;
      current.transferCount30d += row.transferCount30d ?? 0;

      if (classification.classification === "native") {
        current.nativeSupply += supply;
      } else if (classification.classification === "bridged") {
        current.bridgedSupply += supply;
      } else {
        current.unknownClassifications += 1;
      }

      byChain.set(chainKey, current);
    }

    const rows = [...byChain.values()];
    let duneRowsCount = 0;
    let duneAppliedRows = 0;
    let duneDailyRowsWritten = 0;
    let duneDailyError: string | undefined;

    if (DUNE_CHAIN_DAILY_QUERY_ID && DUNE_API_KEY) {
      try {
        const duneDailyRows = await parseDuneUsdcChainDaily(DUNE_CHAIN_DAILY_QUERY_ID, DUNE_API_KEY);
        if (duneDailyRows.length > 0) {
          const totalsByDate = new Map<string, number>();
          for (const row of duneDailyRows) {
            totalsByDate.set(row.date, (totalsByDate.get(row.date) ?? 0) + (row.totalSupply ?? 0));
          }

          await upsertUsdcChainMetricsDaily(
            duneDailyRows.map((row) => ({
              date: row.date,
              chain: row.chain,
              nativeSupply: row.nativeSupply?.toString(),
              bridgedSupply: row.bridgedSupply?.toString(),
              totalSupply: row.totalSupply?.toString(),
              chainSharePct:
                typeof row.totalSupply === "number" && (totalsByDate.get(row.date) ?? 0) > 0
                  ? ((row.totalSupply / (totalsByDate.get(row.date) ?? 1)) * 100).toString()
                  : undefined,
              holders: row.holders?.toString(),
              activeAddresses30d: row.activeAddresses30d?.toString(),
              transferVolume30d: row.transferVolume30d?.toString(),
              transferCount30d: row.transferCount30d?.toString(),
              sourceUrl: `https://api.dune.com/api/v1/query/${DUNE_CHAIN_DAILY_QUERY_ID}/results`,
            })),
          );
          duneDailyRowsWritten = duneDailyRows.length;
        }
      } catch (error) {
        duneDailyError = error instanceof Error ? error.message : "Unknown Dune chain history error";
      }
    }

    if (DUNE_QUERY_ID && DUNE_API_KEY) {
      try {
        const duneRows = await parseDuneUsdcChainMetrics(DUNE_QUERY_ID, DUNE_API_KEY);
        duneRowsCount = duneRows.length;
        const latestDuneByChain = new Map<string, (typeof duneRows)[number]>();
        for (const row of duneRows.sort((a, b) => a.date.localeCompare(b.date))) {
          latestDuneByChain.set(row.chain, row);
        }

        for (const row of rows) {
          const dune = latestDuneByChain.get(row.chain);
          if (!dune) continue;
          let applied = false;
          if (typeof dune.activeAddresses30d === "number") {
            row.activeAddresses30d = dune.activeAddresses30d;
            applied = true;
          }
          if (typeof dune.transferVolume30d === "number") {
            row.transferVolume30d = dune.transferVolume30d;
            applied = true;
          }
          if (typeof dune.transferCount30d === "number") {
            row.transferCount30d = dune.transferCount30d;
            applied = true;
          }
          if (applied) duneAppliedRows += 1;
        }

        await reportSourceStatus({
          sourceName: "Dune",
          sourceType: "third_party",
          endpointOrPage: `https://api.dune.com/api/v1/query/${DUNE_QUERY_ID}/results`,
          updateFrequency: "daily",
          reliabilityTier: "TIER_2_THIRD_PARTY",
          status: duneRows.length > 0 ? "success" : "manual_required",
          error: duneRows.length > 0 ? undefined : "Dune query returned zero rows.",
        });

      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown Dune error";
        await reportSourceStatus({
          sourceName: "Dune",
          sourceType: "third_party",
          endpointOrPage: `https://api.dune.com/api/v1/query/${DUNE_QUERY_ID}/results`,
          updateFrequency: "daily",
          reliabilityTier: "TIER_2_THIRD_PARTY",
          status: "failed",
          error: message,
        });
      }
    }

    if (DUNE_CHAIN_DAILY_QUERY_ID && DUNE_API_KEY) {
      await reportSourceStatus({
        sourceName: "Dune (USDC chain history)",
        sourceType: "third_party",
        endpointOrPage: `https://api.dune.com/api/v1/query/${DUNE_CHAIN_DAILY_QUERY_ID}/results`,
        updateFrequency: "daily",
        reliabilityTier: "TIER_2_THIRD_PARTY",
        status: duneDailyError ? "failed" : duneDailyRowsWritten > 0 ? "success" : "manual_required",
        error: duneDailyError ?? (duneDailyRowsWritten > 0 ? undefined : "Dune chain history query returned zero rows."),
      });
    }

    const totalSupplyAllChains = rows.reduce((sum, row) => sum + row.totalSupply, 0);

    await upsertUsdcChainMetricsDaily(
      rows.map((row) => ({
        date: row.date,
        chain: row.chain,
        nativeSupply: row.nativeSupply.toString(),
        bridgedSupply: row.bridgedSupply.toString(),
        totalSupply: row.totalSupply.toString(),
        chainSharePct: totalSupplyAllChains > 0 ? ((row.totalSupply / totalSupplyAllChains) * 100).toString() : undefined,
        holders: row.holders.toString(),
        activeAddresses30d: row.activeAddresses30d.toString(),
        transferVolume30d: row.transferVolume30d.toString(),
        transferCount30d: row.transferCount30d.toString(),
        sourceUrl: RWA_STABLECOINS_URL,
      })),
    );

    const unknownClassificationCount = rows.reduce((sum, row) => sum + row.unknownClassifications, 0);
    const registryUnavailable = registryRows.length === 0;

    await reportSourceStatus({
      sourceName: "rwa.xyz",
      sourceType: "third_party",
      endpointOrPage: RWA_STABLECOINS_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_2_THIRD_PARTY",
      status: "success",
      error: registryUnavailable
        ? "Chain registry unavailable during this run; native/bridged classification relied on protocol source hints."
        : unknownClassificationCount > 0
          ? `Unknown native/bridged classifications: ${unknownClassificationCount}. Check parser-validation.log for details.`
          : undefined,
    });

    await writeParserValidationLog({
      job: "daily_chain_metrics_sync",
      source: "rwa.xyz + Circle contract registry",
      level: registryUnavailable || unknownClassificationCount > 0 ? "warn" : "info",
      message: "USDC chain metrics synced.",
      details: {
        registryRows: registryRows.length,
        chains: rows.length,
        unknownClassifications: unknownClassificationCount,
        classificationMode: registryUnavailable ? "source_hint_only" : "registry_plus_source_hint",
        duneConfigured: Boolean(DUNE_QUERY_ID && DUNE_API_KEY),
        duneRows: duneRowsCount,
        duneAppliedRows,
        duneDailyRowsWritten,
      },
    });

    return { records: rows.length, unknownClassifications: unknownClassificationCount };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await reportSourceStatus({
      sourceName: "rwa.xyz",
      sourceType: "third_party",
      endpointOrPage: RWA_STABLECOINS_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_2_THIRD_PARTY",
      status: "failed",
      error: message,
    });

    await writeParserValidationLog({
      job: "daily_chain_metrics_sync",
      source: "rwa.xyz + Circle contract registry",
      level: "error",
      message: "Chain metrics sync failed.",
      details: { error: message },
    });

    throw error;
  }
};
