import type { SupplyUsageInputs } from "./types";

const safeDiv = (numerator: number, denominator: number): number | null => {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
};

export const reserveEfficiency = (reserveIncome: number, avgUsdcCirculation: number): number | null => {
  return safeDiv(reserveIncome, avgUsdcCirculation);
};

export const costRetentionRatio = (
  distributionCosts: number,
  totalRevenueAndReserveIncome: number,
): number | null => {
  const ratio = safeDiv(distributionCosts, totalRevenueAndReserveIncome);
  return ratio === null ? null : 1 - ratio;
};

export const netReserveMargin = (
  reserveIncomeValue: number,
  distributionAndTransactionCosts: number,
): number | null => {
  const netReserve = reserveIncomeValue - distributionAndTransactionCosts;
  return safeDiv(netReserve, reserveIncomeValue);
};

export const nativeRatio = (nativeSupply: number, totalSupply: number): number | null => {
  return safeDiv(nativeSupply, totalSupply);
};

export const networkDiversificationIndex = (chainShareFractions: number[]): number | null => {
  if (!chainShareFractions.length) return null;
  const hhi = chainShareFractions.reduce((sum, share) => sum + share * share, 0);
  return 1 - hhi;
};

export const supplyToUsageConversion = ({
  netIssuanceGrowth,
  transferVolumeGrowth,
  activeAddressGrowth,
  volumeWeight = 0.6,
  addressWeight = 0.4,
}: SupplyUsageInputs): number | null => {
  const weightedUsageGrowth = transferVolumeGrowth * volumeWeight + activeAddressGrowth * addressWeight;
  return safeDiv(weightedUsageGrowth, netIssuanceGrowth);
};

export const growthRate = ({ current, previous }: { current: number; previous: number }): number | null => {
  if (previous === 0) return null;
  return (current - previous) / Math.abs(previous);
};
