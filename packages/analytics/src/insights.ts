import type { OverviewInsightInput } from "./types";

const asPct = (value: number): string => `${(value * 100).toFixed(1)}%`;

export const buildOverviewInsights = (input: OverviewInsightInput): string[] => {
  const insights: string[] = [];

  if (
    typeof input.supplyGrowth30d === "number" &&
    typeof input.usageGrowth30d === "number"
  ) {
    if (input.supplyGrowth30d > input.usageGrowth30d) {
      insights.push(
        `Over the last 30 days, supply growth (${asPct(input.supplyGrowth30d)}) exceeded usage growth (${asPct(input.usageGrowth30d)}), signaling weaker supply-to-usage conversion.`,
      );
    } else {
      insights.push(
        `Over the last 30 days, usage growth (${asPct(input.usageGrowth30d)}) kept pace with or exceeded supply growth (${asPct(input.supplyGrowth30d)}), indicating healthier network usage quality.`,
      );
    }
  }

  if (
    typeof input.distributionCostGrowthQoq === "number" &&
    typeof input.reserveIncomeGrowthQoq === "number"
  ) {
    if (input.distributionCostGrowthQoq > input.reserveIncomeGrowthQoq) {
      insights.push("Distribution costs are growing faster than reserve income, which may compress profit conversion.");
    } else {
      insights.push("Reserve income growth is at least keeping pace with distribution costs, suggesting manageable near-term cost pressure.");
    }
  }

  if (typeof input.diversificationDelta30d === "number") {
    if (input.diversificationDelta30d > 0) {
      insights.push("Chain diversification improved, indicating marginal easing in concentration risk.");
    } else if (input.diversificationDelta30d < 0) {
      insights.push("Chain concentration increased, so multichain risk exposure should be monitored closely.");
    }
  }

  return insights.slice(0, 3);
};
