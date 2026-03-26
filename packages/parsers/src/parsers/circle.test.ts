import path from "node:path";
import { describe, expect, it } from "vitest";
import { type CircleQuarterlyReleaseCandidate } from "../types";
import { parseCircleQuarterlyFinancials } from "./circle";

describe("parseCircleQuarterlyFinancials", () => {
  it("extracts deterministic quarterly line items from release html", async () => {
    const fixturePath = path.resolve(
      process.cwd(),
      "src/parsers/fixtures/circle-earnings-sample.html",
    );
    const release: CircleQuarterlyReleaseCandidate = {
      source: {
        sourceName: "Circle IR / SEC filings",
        sourceType: "official",
        sourceTier: "TIER_1_OFFICIAL",
        sourceUrl: "https://www.circle.com/en/investors",
        fetchedAt: new Date().toISOString(),
      },
      period: "2025-Q1",
      fiscalYear: 2025,
      fiscalQuarter: 1,
      earningsPressReleaseUrl: `file://${fixturePath}`,
    };

    const parsed = await parseCircleQuarterlyFinancials(release);

    expect(parsed).not.toBeNull();
    expect(parsed?.period).toBe("2025-Q1");
    expect(parsed?.reserveIncome).toBe(481_400_000);
    expect(parsed?.otherRevenue).toBe(53_200_000);
    expect(parsed?.totalRevenueAndReserveIncome).toBe(534_600_000);
    expect(parsed?.distributionTransactionOtherCosts).toBe(239_900_000);
    expect(parsed?.operatingExpenses).toBe(154_200_000);
    expect(parsed?.adjustedOperatingExpenses).toBe(138_300_000);
    expect(parsed?.netIncome).toBe(155_700_000);
    expect(parsed?.avgUsdcCirculation).toBe(32_100_000_000);
    expect(parsed?.missingMetrics).toHaveLength(0);
    expect(parsed?.reportedAt).toBe("2025-05-07");
  });
});
