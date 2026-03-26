import { upsertChainRegistry } from "@circle-monitor/db";
import { parseCircleContractRegistryPage } from "@circle-monitor/parsers";
import { writeParserValidationLog } from "../lib/parser-validation-log";
import { reportSourceStatus } from "../lib/source-status";

const CIRCLE_CONTRACT_REGISTRY_URL =
  process.env.CIRCLE_CONTRACT_REGISTRY_URL ??
  "https://developers.circle.com/stablecoins/usdc-contract-addresses";

export const contractRegistrySync = async () => {
  try {
    const rows = await parseCircleContractRegistryPage(CIRCLE_CONTRACT_REGISTRY_URL);

    if (!rows.length) {
      await reportSourceStatus({
        sourceName: "Circle Developer Contract Addresses",
        sourceType: "official",
        endpointOrPage: CIRCLE_CONTRACT_REGISTRY_URL,
        updateFrequency: "daily",
        reliabilityTier: "TIER_1_OFFICIAL",
        status: "manual_required",
        error:
          "No mainnet contract rows were parsed from the official contract address page. Selectors should be reviewed.",
      });

      await writeParserValidationLog({
        job: "contract_registry_sync",
        source: "Circle Developer Contract Addresses",
        level: "warn",
        message: "No registry rows parsed.",
        details: { endpoint: CIRCLE_CONTRACT_REGISTRY_URL },
      });

      return { records: 0, note: "manual_required" };
    }

    await upsertChainRegistry(
      rows.map((row) => ({
        chain: row.chain,
        officialNative: row.officialNative,
        contractAddress: row.contractAddress,
        sourceUrl: row.sourceUrl,
      })),
    );

    await reportSourceStatus({
      sourceName: "Circle Developer Contract Addresses",
      sourceType: "official",
      endpointOrPage: CIRCLE_CONTRACT_REGISTRY_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_1_OFFICIAL",
      status: "success",
    });

    await writeParserValidationLog({
      job: "contract_registry_sync",
      source: "Circle Developer Contract Addresses",
      level: "info",
      message: "Contract registry synced.",
      details: {
        endpoint: CIRCLE_CONTRACT_REGISTRY_URL,
        records: rows.length,
      },
    });

    return { records: rows.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await reportSourceStatus({
      sourceName: "Circle Developer Contract Addresses",
      sourceType: "official",
      endpointOrPage: CIRCLE_CONTRACT_REGISTRY_URL,
      updateFrequency: "daily",
      reliabilityTier: "TIER_1_OFFICIAL",
      status: "failed",
      error: message,
    });

    await writeParserValidationLog({
      job: "contract_registry_sync",
      source: "Circle Developer Contract Addresses",
      level: "error",
      message: "Contract registry sync failed.",
      details: { error: message },
    });

    throw error;
  }
};
