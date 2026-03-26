import { desc, gte } from "drizzle-orm";
import { getDatabase } from "../client";
import {
  chainRegistry,
  companyQuarterlyFinancials,
  derivedScoresDaily,
  usdcChainMetricsDaily,
  usdcSupplyDaily,
} from "../schema";

export type TimeRange = "30D" | "90D" | "1Y" | "ALL";

const toDays = (range: TimeRange): number | null => {
  if (range === "30D") return 30;
  if (range === "90D") return 90;
  if (range === "1Y") return 365;
  return null;
};

const toDateString = (days: number): string => {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
};

const toNumber = (value: unknown): number | null => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

export const getLatestQuarterFinancial = async () => {
  const db = getDatabase();
  if (!db) return null;

  const rows = await db
    .select()
    .from(companyQuarterlyFinancials)
    .orderBy(desc(companyQuarterlyFinancials.reportedAt))
    .limit(1);

  return rows[0] ?? null;
};

export const getCompanyFinancialSeries = async (range: TimeRange) => {
  const db = getDatabase();
  if (!db) return [];

  const rows = await db
    .select()
    .from(companyQuarterlyFinancials)
    .orderBy(companyQuarterlyFinancials.reportedAt);

  if (range === "ALL") return rows;
  const days = toDays(range);
  if (!days) return rows;
  const cutoff = toDateString(days);
  return rows.filter((row) => (row.reportedAt ?? "") >= cutoff);
};

export const getUsdcSupplySeries = async (range: TimeRange) => {
  const db = getDatabase();
  if (!db) return [];

  if (range === "ALL") {
    return db.select().from(usdcSupplyDaily).orderBy(usdcSupplyDaily.date);
  }

  const days = toDays(range);
  if (!days) return [];
  const cutoff = toDateString(days);
  return db
    .select()
    .from(usdcSupplyDaily)
    .where(gte(usdcSupplyDaily.date, cutoff))
    .orderBy(usdcSupplyDaily.date);
};

export const getUsdcChainSeries = async (range: TimeRange) => {
  const db = getDatabase();
  if (!db) return [];

  if (range === "ALL") {
    return db.select().from(usdcChainMetricsDaily).orderBy(usdcChainMetricsDaily.date);
  }

  const days = toDays(range);
  if (!days) return [];
  const cutoff = toDateString(days);
  return db
    .select()
    .from(usdcChainMetricsDaily)
    .where(gte(usdcChainMetricsDaily.date, cutoff))
    .orderBy(usdcChainMetricsDaily.date);
};

export const getLatestDerivedScores = async () => {
  const db = getDatabase();
  if (!db) return null;

  const rows = await db
    .select()
    .from(derivedScoresDaily)
    .orderBy(desc(derivedScoresDaily.date))
    .limit(1);

  return rows[0] ?? null;
};

export const getChainRegistryRecords = async () => {
  const db = getDatabase();
  if (!db) return [];

  return db.select().from(chainRegistry).orderBy(chainRegistry.chain);
};

export const getOverviewKpis = async () => {
  const [latestSupply] = await Promise.all([getUsdcSupplySeries("30D")]);
  const latestFinancial = await getLatestQuarterFinancial();
  const latestDerived = await getLatestDerivedScores();

  const supplySnapshot = latestSupply.at(-1);

  return {
    circulatingSupply: toNumber(supplySnapshot?.circulatingSupply),
    marketCap: toNumber(supplySnapshot?.marketCap),
    latestReserveIncome: toNumber(latestFinancial?.reserveIncome),
    latestDistributionCosts: toNumber(latestFinancial?.distributionTransactionOtherCosts),
    latestNetIncome: toNumber(latestFinancial?.netIncome),
    nativeVsBridgedRatio: toNumber(latestDerived?.nativeRatio),
    latestSupplyDate: supplySnapshot?.date ?? null,
    latestFinancialDate: latestFinancial?.reportedAt ?? null,
  };
};
