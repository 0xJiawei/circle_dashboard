import {
  parseCircleContractRegistryPage,
  parseCircleQuarterlyFromSec,
  parseCircleTransparencySnapshot,
  parseRwaUsdcStablecoinsPage,
} from "@circle-monitor/parsers";

const CIRCLE_CONTRACT_REGISTRY_URL =
  process.env.CIRCLE_CONTRACT_REGISTRY_URL ??
  "https://developers.circle.com/stablecoins/usdc-contract-addresses";
const CIRCLE_SUPPLY_URL = process.env.CIRCLE_SUPPLY_URL ?? "https://www.circle.com/transparency";
const RWA_STABLECOINS_URL = process.env.RWA_STABLECOINS_URL ?? "https://app.rwa.xyz/stablecoins";

const main = async () => {
  console.log("[probe] start");

  const contracts = await parseCircleContractRegistryPage(CIRCLE_CONTRACT_REGISTRY_URL);
  console.log("[probe] contracts", {
    endpoint: CIRCLE_CONTRACT_REGISTRY_URL,
    rows: contracts.length,
    sample: contracts.slice(0, 2),
  });

  const circleSupply = await parseCircleTransparencySnapshot(CIRCLE_SUPPLY_URL);
  console.log("[probe] circleSupply", {
    endpoint: CIRCLE_SUPPLY_URL,
    hasSnapshot: Boolean(circleSupply),
    snapshot: circleSupply
      ? {
          date: circleSupply.date,
          circulatingSupply: circleSupply.circulatingSupply ?? null,
          minted: circleSupply.minted ?? null,
          redeemed: circleSupply.redeemed ?? null,
          netIssuance: circleSupply.netIssuance ?? null,
        }
      : null,
  });

  const rwa = await parseRwaUsdcStablecoinsPage(RWA_STABLECOINS_URL);
  console.log("[probe] rwa", {
    endpoint: RWA_STABLECOINS_URL,
    hasSupplySnapshot: Boolean(rwa.supplySnapshot),
    chainRows: rwa.chainTokenRows.length,
  });

  const sec = await parseCircleQuarterlyFromSec();
  console.log("[probe] sec", {
    hasQuarter: Boolean(sec),
    period: sec?.period ?? null,
    sourceUrl: sec?.sourceUrl ?? null,
    missingMetrics: sec?.missingMetrics ?? [],
  });

  console.log("[probe] done");
};

main().catch((error) => {
  console.error("[probe] failed", error);
  process.exit(1);
});
