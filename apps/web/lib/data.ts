import { buildOverviewInsights, networkDiversificationIndex } from "@circle-monitor/analytics";
import {
  getCompanyFinancialSeries,
  getLatestQuarterFinancial,
  getOverviewKpis,
  getUsdcChainSeries,
  getUsdcSupplySeries,
  type TimeRange,
} from "@circle-monitor/db";
import { toNumber } from "./format";

const sumBy = <T>(rows: T[], selector: (row: T) => number | null) => {
  return rows.reduce((total, row) => total + (selector(row) ?? 0), 0);
};

const growth = (current: number | null, previous: number | null): number | null => {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
};

export interface OverviewData {
  kpis: {
    circulatingSupply: number | null;
    marketCap: number | null;
    transferVolume30d: number | null;
    activeAddresses30d: number | null;
    latestReserveIncome: number | null;
    latestDistributionCosts: number | null;
    latestNetIncome: number | null;
    nativeVsBridgedRatio: number | null;
  };
  supplySeries: Array<{ date: string; circulatingSupply: number | null; netIssuance: number | null }>;
  chainSeries: Array<{
    date: string;
    chain: string;
    nativeSupply: number | null;
    bridgedSupply: number | null;
    totalSupply: number | null;
    transferVolume30d: number | null;
    activeAddresses30d: number | null;
  }>;
  companySeries: Array<{
    period: string;
    reportedAt: string | null;
    reserveIncome: number | null;
    distributionCosts: number | null;
    netIncome: number | null;
    totalRevenue: number | null;
    operatingExpenses: number | null;
    adjustedOperatingExpenses: number | null;
    avgUsdcCirculation: number | null;
  }>;
  insights: string[];
  metadata: {
    supplyUpdatedAt: string | null;
    financialUpdatedAt: string | null;
    chainUpdatedAt: string | null;
  };
}

const latestByDate = <T extends { date: string }>(rows: T[]): T[] => {
  const latestDate = rows.at(-1)?.date;
  if (!latestDate) return [];
  return rows.filter((row) => row.date === latestDate);
};

export const getOverviewData = async (range: TimeRange): Promise<OverviewData> => {
  const [kpis, supplyRows, chainRows, companyRows] = await Promise.all([
    getOverviewKpis(),
    getUsdcSupplySeries(range),
    getUsdcChainSeries(range),
    getCompanyFinancialSeries("ALL"),
  ]);

  const latestChainRows = latestByDate(chainRows.map((row) => ({ ...row, date: String(row.date) })));

  const transferVolume30d = sumBy(latestChainRows, (row) => toNumber(row.transferVolume30d));
  const activeAddresses30d = sumBy(latestChainRows, (row) => toNumber(row.activeAddresses30d));

  const supplySeries = supplyRows.map((row) => ({
    date: String(row.date),
    circulatingSupply: toNumber(row.circulatingSupply),
    netIssuance: toNumber(row.netIssuance),
  }));

  const normalizedChainRows = chainRows.map((row) => ({
    date: String(row.date),
    chain: row.chain,
    nativeSupply: toNumber(row.nativeSupply),
    bridgedSupply: toNumber(row.bridgedSupply),
    totalSupply: toNumber(row.totalSupply),
    transferVolume30d: toNumber(row.transferVolume30d),
    activeAddresses30d: toNumber(row.activeAddresses30d),
  }));

  const normalizedCompanyRows = companyRows.map((row) => ({
    period: row.period,
    reportedAt: row.reportedAt ? String(row.reportedAt) : null,
    reserveIncome: toNumber(row.reserveIncome),
    distributionCosts: toNumber(row.distributionTransactionOtherCosts),
    netIncome: toNumber(row.netIncome),
    totalRevenue: toNumber(row.totalRevenueAndReserveIncome),
    operatingExpenses: toNumber(row.operatingExpenses),
    adjustedOperatingExpenses: toNumber(row.adjustedOperatingExpenses),
    avgUsdcCirculation: toNumber(row.avgUsdcCirculation),
  }));

  const latestSupply = supplySeries.at(-1);
  const previousSupply = supplySeries.at(0);
  const supplyGrowth30d = growth(latestSupply?.circulatingSupply ?? null, previousSupply?.circulatingSupply ?? null);

  const groupedByDate = new Map<string, typeof normalizedChainRows>();
  for (const row of normalizedChainRows) {
    const list = groupedByDate.get(row.date) ?? [];
    list.push(row);
    groupedByDate.set(row.date, list);
  }

  const dateKeys = [...groupedByDate.keys()].sort();
  const firstDateRows = groupedByDate.get(dateKeys[0] ?? "") ?? [];
  const lastDateRows = groupedByDate.get(dateKeys.at(-1) ?? "") ?? [];

  const usageGrowth30d = growth(
    sumBy(lastDateRows, (row) => row.transferVolume30d),
    sumBy(firstDateRows, (row) => row.transferVolume30d),
  );

  const diversificationDelta30d = (() => {
    const firstShares = firstDateRows
      .map((row) => row.totalSupply)
      .filter((value): value is number => typeof value === "number");
    const lastShares = lastDateRows
      .map((row) => row.totalSupply)
      .filter((value): value is number => typeof value === "number");

    const normalizeShares = (values: number[]) => {
      const total = values.reduce((sum, value) => sum + value, 0);
      if (total === 0) return [];
      return values.map((value) => value / total);
    };

    const first = networkDiversificationIndex(normalizeShares(firstShares));
    const last = networkDiversificationIndex(normalizeShares(lastShares));
    if (first === null || last === null) return undefined;
    return last - first;
  })();

  const latestQuarter = normalizedCompanyRows.at(-1);
  const previousQuarter = normalizedCompanyRows.at(-2);

  const insights = buildOverviewInsights({
    supplyGrowth30d: supplyGrowth30d ?? undefined,
    usageGrowth30d: usageGrowth30d ?? undefined,
    distributionCostGrowthQoq: growth(
      latestQuarter?.distributionCosts ?? null,
      previousQuarter?.distributionCosts ?? null,
    ) ?? undefined,
    reserveIncomeGrowthQoq: growth(
      latestQuarter?.reserveIncome ?? null,
      previousQuarter?.reserveIncome ?? null,
    ) ?? undefined,
    diversificationDelta30d,
  });

  return {
    kpis: {
      circulatingSupply: kpis.circulatingSupply,
      marketCap: kpis.marketCap,
      transferVolume30d: transferVolume30d || null,
      activeAddresses30d: activeAddresses30d || null,
      latestReserveIncome: kpis.latestReserveIncome,
      latestDistributionCosts: kpis.latestDistributionCosts,
      latestNetIncome: kpis.latestNetIncome,
      nativeVsBridgedRatio: kpis.nativeVsBridgedRatio,
    },
    supplySeries,
    chainSeries: normalizedChainRows,
    companySeries: normalizedCompanyRows,
    insights,
    metadata: {
      supplyUpdatedAt: kpis.latestSupplyDate ? String(kpis.latestSupplyDate) : null,
      financialUpdatedAt: kpis.latestFinancialDate ? String(kpis.latestFinancialDate) : null,
      chainUpdatedAt: normalizedChainRows.at(-1)?.date ?? null,
    },
  };
};

export const getCompanyPageData = async (range: TimeRange) => {
  const normalizedRange = range === "30D" || range === "90D" ? "1Y" : range;
  const rows = await getCompanyFinancialSeries(normalizedRange);
  return rows.map((row) => ({
    period: row.period,
    reportedAt: row.reportedAt ? String(row.reportedAt) : null,
    reserveIncome: toNumber(row.reserveIncome),
    otherRevenue: toNumber(row.otherRevenue),
    totalRevenue: toNumber(row.totalRevenueAndReserveIncome),
    distributionCosts: toNumber(row.distributionTransactionOtherCosts),
    operatingExpenses: toNumber(row.operatingExpenses),
    adjustedOperatingExpenses: toNumber(row.adjustedOperatingExpenses),
    netIncome: toNumber(row.netIncome),
    avgUsdcCirculation: toNumber(row.avgUsdcCirculation),
    reserveEfficiency: toNumber(row.reserveEfficiency),
  }));
};

export const getSupplyPageData = async (range: TimeRange) => {
  const rows = await getUsdcSupplySeries(range);
  return rows.map((row) => ({
    date: String(row.date),
    circulatingSupply: toNumber(row.circulatingSupply),
    tokenSupply: toNumber(row.tokenSupply),
    marketCap: toNumber(row.marketCap),
    minted: toNumber(row.minted),
    redeemed: toNumber(row.redeemed),
    netIssuance: toNumber(row.netIssuance),
  }));
};

export const getChainsPageData = async (range: TimeRange) => {
  const rows = await getUsdcChainSeries(range);
  return rows.map((row) => ({
    date: String(row.date),
    chain: row.chain,
    nativeSupply: toNumber(row.nativeSupply),
    bridgedSupply: toNumber(row.bridgedSupply),
    totalSupply: toNumber(row.totalSupply),
    chainSharePct: toNumber(row.chainSharePct),
    holders: toNumber(row.holders),
    activeAddresses30d: toNumber(row.activeAddresses30d),
    transferVolume30d: toNumber(row.transferVolume30d),
  }));
};

export const getLatestFinancialDate = async () => {
  const latest = await getLatestQuarterFinancial();
  return latest?.reportedAt ? String(latest.reportedAt) : null;
};
