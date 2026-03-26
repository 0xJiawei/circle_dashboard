import { and, gte, lte, notInArray, sql } from "drizzle-orm";
import { getDatabase } from "../client";
import {
  chainRegistry,
  companyQuarterlyFinancials,
  derivedScoresDaily,
  eventsTimeline,
  sourceRegistry,
  usdcChainMetricsDaily,
  usdcSupplyDaily,
} from "../schema";

const excluded = <T extends { name: string }>(column: T) => sql.raw(`excluded."${column.name}"`);

export interface SourceRegistryUpsertInput {
  sourceName: string;
  sourceType: string;
  endpointOrPage: string;
  updateFrequency: string;
  reliabilityTier: string;
  parserStatus: string;
  lastSuccessAt?: Date;
  lastErrorAt?: Date;
  lastErrorMessage?: string;
}

export const upsertSourceRegistry = async (rows: SourceRegistryUpsertInput[]) => {
  const db = getDatabase();
  if (!db || !rows.length) return;

  await db
    .insert(sourceRegistry)
    .values(rows)
    .onConflictDoUpdate({
      target: sourceRegistry.sourceName,
      set: {
        sourceType: excluded(sourceRegistry.sourceType),
        endpointOrPage: excluded(sourceRegistry.endpointOrPage),
        updateFrequency: excluded(sourceRegistry.updateFrequency),
        reliabilityTier: excluded(sourceRegistry.reliabilityTier),
        parserStatus: excluded(sourceRegistry.parserStatus),
        lastSuccessAt: excluded(sourceRegistry.lastSuccessAt),
        lastErrorAt: excluded(sourceRegistry.lastErrorAt),
        lastErrorMessage: excluded(sourceRegistry.lastErrorMessage),
        updatedAt: new Date(),
      },
    });
};

export const upsertUsdcSupplyDaily = async (rows: Array<typeof usdcSupplyDaily.$inferInsert>) => {
  const db = getDatabase();
  if (!db || !rows.length) return;

  await db
    .insert(usdcSupplyDaily)
    .values(rows)
    .onConflictDoUpdate({
      target: usdcSupplyDaily.date,
      set: {
        circulatingSupply: excluded(usdcSupplyDaily.circulatingSupply),
        tokenSupply: excluded(usdcSupplyDaily.tokenSupply),
        marketCap: excluded(usdcSupplyDaily.marketCap),
        reserveValue: excluded(usdcSupplyDaily.reserveValue),
        price: excluded(usdcSupplyDaily.price),
        minted: excluded(usdcSupplyDaily.minted),
        redeemed: excluded(usdcSupplyDaily.redeemed),
        netIssuance: excluded(usdcSupplyDaily.netIssuance),
        sourceUrl: excluded(usdcSupplyDaily.sourceUrl),
        updatedAt: new Date(),
      },
    });
};

export const upsertUsdcChainMetricsDaily = async (
  rows: Array<typeof usdcChainMetricsDaily.$inferInsert>,
) => {
  const db = getDatabase();
  if (!db || !rows.length) return;

  await db
    .insert(usdcChainMetricsDaily)
    .values(rows)
    .onConflictDoUpdate({
      target: [usdcChainMetricsDaily.date, usdcChainMetricsDaily.chain],
      set: {
        nativeSupply: excluded(usdcChainMetricsDaily.nativeSupply),
        bridgedSupply: excluded(usdcChainMetricsDaily.bridgedSupply),
        totalSupply: excluded(usdcChainMetricsDaily.totalSupply),
        chainSharePct: excluded(usdcChainMetricsDaily.chainSharePct),
        holders: excluded(usdcChainMetricsDaily.holders),
        activeAddresses30d: excluded(usdcChainMetricsDaily.activeAddresses30d),
        transferVolume30d: excluded(usdcChainMetricsDaily.transferVolume30d),
        transferCount30d: excluded(usdcChainMetricsDaily.transferCount30d),
        velocityProxy: excluded(usdcChainMetricsDaily.velocityProxy),
        sourceUrl: excluded(usdcChainMetricsDaily.sourceUrl),
        updatedAt: new Date(),
      },
    });
};

export const upsertCompanyQuarterlyFinancials = async (
  rows: Array<typeof companyQuarterlyFinancials.$inferInsert>,
) => {
  const db = getDatabase();
  if (!db || !rows.length) return;

  await db
    .insert(companyQuarterlyFinancials)
    .values(rows)
    .onConflictDoUpdate({
      target: companyQuarterlyFinancials.period,
      set: {
        fiscalYear: excluded(companyQuarterlyFinancials.fiscalYear),
        fiscalQuarter: excluded(companyQuarterlyFinancials.fiscalQuarter),
        reserveIncome: excluded(companyQuarterlyFinancials.reserveIncome),
        otherRevenue: excluded(companyQuarterlyFinancials.otherRevenue),
        totalRevenueAndReserveIncome: excluded(companyQuarterlyFinancials.totalRevenueAndReserveIncome),
        distributionTransactionOtherCosts: excluded(companyQuarterlyFinancials.distributionTransactionOtherCosts),
        operatingExpenses: excluded(companyQuarterlyFinancials.operatingExpenses),
        adjustedOperatingExpenses: excluded(companyQuarterlyFinancials.adjustedOperatingExpenses),
        netIncome: excluded(companyQuarterlyFinancials.netIncome),
        avgUsdcCirculation: excluded(companyQuarterlyFinancials.avgUsdcCirculation),
        reserveEfficiency: excluded(companyQuarterlyFinancials.reserveEfficiency),
        sourceUrl: excluded(companyQuarterlyFinancials.sourceUrl),
        reportedAt: excluded(companyQuarterlyFinancials.reportedAt),
        updatedAt: new Date(),
      },
    });
};

export const deleteCompanyQuarterlyFinancialsNotInPeriods = async (
  periods: string[],
  fiscalYearRange?: { min: number; max: number },
) => {
  const db = getDatabase();
  if (!db || !periods.length) return;

  if (!fiscalYearRange) {
    await db
      .delete(companyQuarterlyFinancials)
      .where(notInArray(companyQuarterlyFinancials.period, periods));
    return;
  }

  await db.delete(companyQuarterlyFinancials).where(
    and(
      gte(companyQuarterlyFinancials.fiscalYear, fiscalYearRange.min),
      lte(companyQuarterlyFinancials.fiscalYear, fiscalYearRange.max),
      notInArray(companyQuarterlyFinancials.period, periods),
    ),
  );
};

export const upsertDerivedScoresDaily = async (rows: Array<typeof derivedScoresDaily.$inferInsert>) => {
  const db = getDatabase();
  if (!db || !rows.length) return;

  await db
    .insert(derivedScoresDaily)
    .values(rows)
    .onConflictDoUpdate({
      target: derivedScoresDaily.date,
      set: {
        nativeRatio: excluded(derivedScoresDaily.nativeRatio),
        diversificationIndex: excluded(derivedScoresDaily.diversificationIndex),
        supplyToUsageConversion: excluded(derivedScoresDaily.supplyToUsageConversion),
        usdcQualityScore: excluded(derivedScoresDaily.usdcQualityScore),
        coinbaseDependencyScore: excluded(derivedScoresDaily.coinbaseDependencyScore),
        updatedAt: new Date(),
      },
    });
};

export const upsertChainRegistry = async (rows: Array<typeof chainRegistry.$inferInsert>) => {
  const db = getDatabase();
  if (!db || !rows.length) return;

  await db
    .insert(chainRegistry)
    .values(rows)
    .onConflictDoUpdate({
      target: chainRegistry.chain,
      set: {
        officialNative: excluded(chainRegistry.officialNative),
        contractAddress: excluded(chainRegistry.contractAddress),
        launchDate: excluded(chainRegistry.launchDate),
        standard: excluded(chainRegistry.standard),
        cctpSupported: excluded(chainRegistry.cctpSupported),
        sourceUrl: excluded(chainRegistry.sourceUrl),
        updatedAt: new Date(),
      },
    });
};

export const insertEventsTimeline = async (rows: Array<typeof eventsTimeline.$inferInsert>) => {
  const db = getDatabase();
  if (!db || !rows.length) return;
  await db.insert(eventsTimeline).values(rows);
};
