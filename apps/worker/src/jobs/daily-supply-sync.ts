import { upsertUsdcSupplyDaily } from "@circle-monitor/db";
import {
  parseDuneUsdcSupplyDaily,
  parseCircleTransparencySnapshot,
  parseRwaUsdcStablecoinsPage,
} from "@circle-monitor/parsers";
import { writeParserValidationLog } from "../lib/parser-validation-log";
import { reportSourceStatus } from "../lib/source-status";

const CIRCLE_SUPPLY_URL = process.env.CIRCLE_SUPPLY_URL ?? "https://www.circle.com/transparency";
const RWA_STABLECOINS_URL = process.env.RWA_STABLECOINS_URL ?? "https://app.rwa.xyz/stablecoins";
const DUNE_API_KEY = process.env.DUNE_API_KEY;
const DUNE_SUPPLY_QUERY_ID = process.env.DUNE_USDC_SUPPLY_QUERY_ID;

export const dailySupplySync = async () => {
  try {
    const [circleSnapshot, rwaData] = await Promise.all([
      parseCircleTransparencySnapshot(CIRCLE_SUPPLY_URL),
      parseRwaUsdcStablecoinsPage(RWA_STABLECOINS_URL),
    ]);

    const rwaSnapshot = rwaData.supplySnapshot;
    const snapshotDate =
      circleSnapshot?.date ?? rwaSnapshot?.date ?? new Date().toISOString().slice(0, 10);

    const merged = {
      date: snapshotDate,
      circulatingSupply: circleSnapshot?.circulatingSupply ?? rwaSnapshot?.circulatingSupply,
      tokenSupply: rwaSnapshot?.tokenSupply ?? circleSnapshot?.tokenSupply,
      marketCap: rwaSnapshot?.marketCap ?? circleSnapshot?.marketCap,
      reserveValue: circleSnapshot?.reserveValue,
      price: circleSnapshot?.price ?? rwaSnapshot?.price,
      minted: circleSnapshot?.minted ?? rwaSnapshot?.minted,
      redeemed: circleSnapshot?.redeemed ?? rwaSnapshot?.redeemed,
      netIssuance:
        circleSnapshot?.netIssuance ??
        rwaSnapshot?.netIssuance ??
        (typeof (circleSnapshot?.minted ?? rwaSnapshot?.minted) === "number" &&
        typeof (circleSnapshot?.redeemed ?? rwaSnapshot?.redeemed) === "number"
          ? (circleSnapshot?.minted ?? rwaSnapshot?.minted ?? 0) -
            (circleSnapshot?.redeemed ?? rwaSnapshot?.redeemed ?? 0)
          : undefined),
      sourceUrl: circleSnapshot?.source.sourceUrl ?? rwaSnapshot?.source.sourceUrl ?? CIRCLE_SUPPLY_URL,
    };

    if (
      merged.circulatingSupply === undefined &&
      merged.tokenSupply === undefined &&
      merged.marketCap === undefined &&
      merged.minted === undefined &&
      merged.redeemed === undefined &&
      merged.netIssuance === undefined
    ) {
      throw new Error("No usable supply metrics extracted from configured sources.");
    }

    let duneRowsWritten = 0;
    if (DUNE_API_KEY && DUNE_SUPPLY_QUERY_ID) {
      try {
        const duneRows = await parseDuneUsdcSupplyDaily(DUNE_SUPPLY_QUERY_ID, DUNE_API_KEY);
        if (duneRows.length > 0) {
          await upsertUsdcSupplyDaily(
            duneRows.map((row) => ({
              date: row.date,
              circulatingSupply: row.circulatingSupply?.toString(),
              tokenSupply: row.tokenSupply?.toString(),
              marketCap: row.marketCap?.toString(),
              minted: row.minted?.toString(),
              redeemed: row.redeemed?.toString(),
              netIssuance: row.netIssuance?.toString(),
              sourceUrl: `https://api.dune.com/api/v1/query/${DUNE_SUPPLY_QUERY_ID}/results`,
            })),
          );
          duneRowsWritten = duneRows.length;
        }

        await reportSourceStatus({
          sourceName: "Dune (USDC supply history)",
          sourceType: "third_party",
          endpointOrPage: `https://api.dune.com/api/v1/query/${DUNE_SUPPLY_QUERY_ID}/results`,
          updateFrequency: "daily",
          reliabilityTier: "TIER_2_THIRD_PARTY",
          status: duneRows.length > 0 ? "success" : "manual_required",
          error: duneRows.length > 0 ? undefined : "Dune supply query returned zero rows.",
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown Dune error";
        await reportSourceStatus({
          sourceName: "Dune (USDC supply history)",
          sourceType: "third_party",
          endpointOrPage: `https://api.dune.com/api/v1/query/${DUNE_SUPPLY_QUERY_ID}/results`,
          updateFrequency: "daily",
          reliabilityTier: "TIER_2_THIRD_PARTY",
          status: "failed",
          error: message,
        });
      }
    }

    await upsertUsdcSupplyDaily([
      {
        date: merged.date,
        circulatingSupply: merged.circulatingSupply?.toString(),
        tokenSupply: merged.tokenSupply?.toString(),
        marketCap: merged.marketCap?.toString(),
        reserveValue: merged.reserveValue?.toString(),
        price: merged.price?.toString(),
        minted: merged.minted?.toString(),
        redeemed: merged.redeemed?.toString(),
        netIssuance: merged.netIssuance?.toString(),
        sourceUrl: merged.sourceUrl,
      },
    ]);

    await reportSourceStatus({
      sourceName: "Circle Transparency",
      sourceType: "official",
      endpointOrPage: CIRCLE_SUPPLY_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_1_OFFICIAL",
      status: circleSnapshot ? "success" : "manual_required",
      error: circleSnapshot
        ? undefined
        : "Circle snapshot parsed with missing key metrics. Fallback fields sourced from rwa.xyz where available.",
    });

    await reportSourceStatus({
      sourceName: "rwa.xyz",
      sourceType: "third_party",
      endpointOrPage: RWA_STABLECOINS_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_2_THIRD_PARTY",
      status: rwaSnapshot ? "success" : "manual_required",
      error: rwaSnapshot
        ? undefined
        : "USDC row not found in rwa stablecoins payload for this run.",
    });

    await writeParserValidationLog({
      job: "daily_supply_sync",
      source: "Circle Transparency + rwa.xyz",
      level: "info",
      message: "Merged supply snapshot written.",
      details: {
        date: merged.date,
        hasCircleSnapshot: Boolean(circleSnapshot),
        hasRwaSnapshot: Boolean(rwaSnapshot),
        duneRowsWritten,
        circulatingSupply: merged.circulatingSupply ?? null,
        tokenSupply: merged.tokenSupply ?? null,
        marketCap: merged.marketCap ?? null,
      },
    });

    return { records: 1 };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    await reportSourceStatus({
      sourceName: "Circle Transparency",
      sourceType: "official",
      endpointOrPage: CIRCLE_SUPPLY_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_1_OFFICIAL",
      status: "failed",
      error: message,
    });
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
      job: "daily_supply_sync",
      source: "Circle Transparency + rwa.xyz",
      level: "error",
      message: "Supply sync failed.",
      details: { error: message },
    });

    throw error;
  }
};
