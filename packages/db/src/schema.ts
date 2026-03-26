import {
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const companyQuarterlyFinancials = pgTable(
  "company_quarterly_financials",
  {
    period: varchar("period", { length: 16 }).notNull(),
    fiscalYear: integer("fiscal_year").notNull(),
    fiscalQuarter: integer("fiscal_quarter").notNull(),
    reserveIncome: numeric("reserve_income", { precision: 20, scale: 2 }),
    otherRevenue: numeric("other_revenue", { precision: 20, scale: 2 }),
    totalRevenueAndReserveIncome: numeric("total_revenue_and_reserve_income", { precision: 20, scale: 2 }),
    distributionTransactionOtherCosts: numeric("distribution_transaction_other_costs", {
      precision: 20,
      scale: 2,
    }),
    operatingExpenses: numeric("operating_expenses", { precision: 20, scale: 2 }),
    adjustedOperatingExpenses: numeric("adjusted_operating_expenses", { precision: 20, scale: 2 }),
    netIncome: numeric("net_income", { precision: 20, scale: 2 }),
    avgUsdcCirculation: numeric("avg_usdc_circulation", { precision: 24, scale: 2 }),
    reserveEfficiency: numeric("reserve_efficiency", { precision: 20, scale: 8 }),
    sourceUrl: text("source_url"),
    reportedAt: date("reported_at"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [primaryKey({ columns: [table.period] })],
);

export const usdcSupplyDaily = pgTable("usdc_supply_daily", {
  date: date("date").primaryKey(),
  circulatingSupply: numeric("circulating_supply", { precision: 24, scale: 2 }),
  tokenSupply: numeric("token_supply", { precision: 24, scale: 2 }),
  marketCap: numeric("market_cap", { precision: 24, scale: 2 }),
  reserveValue: numeric("reserve_value", { precision: 24, scale: 2 }),
  price: numeric("price", { precision: 18, scale: 8 }),
  minted: numeric("minted", { precision: 24, scale: 2 }),
  redeemed: numeric("redeemed", { precision: 24, scale: 2 }),
  netIssuance: numeric("net_issuance", { precision: 24, scale: 2 }),
  sourceUrl: text("source_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const usdcChainMetricsDaily = pgTable(
  "usdc_chain_metrics_daily",
  {
    date: date("date").notNull(),
    chain: text("chain").notNull(),
    nativeSupply: numeric("native_supply", { precision: 24, scale: 2 }),
    bridgedSupply: numeric("bridged_supply", { precision: 24, scale: 2 }),
    totalSupply: numeric("total_supply", { precision: 24, scale: 2 }),
    chainSharePct: numeric("chain_share_pct", { precision: 10, scale: 6 }),
    holders: numeric("holders", { precision: 24, scale: 2 }),
    activeAddresses30d: numeric("active_addresses_30d", { precision: 24, scale: 2 }),
    transferVolume30d: numeric("transfer_volume_30d", { precision: 24, scale: 2 }),
    transferCount30d: numeric("transfer_count_30d", { precision: 24, scale: 2 }),
    velocityProxy: numeric("velocity_proxy", { precision: 20, scale: 8 }),
    sourceUrl: text("source_url"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("usdc_chain_metrics_daily_unique").on(table.date, table.chain)],
);

export const derivedScoresDaily = pgTable("derived_scores_daily", {
  date: date("date").primaryKey(),
  nativeRatio: numeric("native_ratio", { precision: 10, scale: 6 }),
  diversificationIndex: numeric("diversification_index", { precision: 10, scale: 6 }),
  supplyToUsageConversion: numeric("supply_to_usage_conversion", { precision: 20, scale: 8 }),
  usdcQualityScore: numeric("usdc_quality_score", { precision: 10, scale: 4 }),
  coinbaseDependencyScore: numeric("coinbase_dependency_score", { precision: 10, scale: 4 }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const chainRegistry = pgTable("chain_registry", {
  chain: text("chain").primaryKey(),
  officialNative: boolean("official_native").notNull(),
  contractAddress: text("contract_address"),
  launchDate: date("launch_date"),
  standard: text("standard"),
  cctpSupported: boolean("cctp_supported"),
  sourceUrl: text("source_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const eventsTimeline = pgTable("events_timeline", {
  date: date("date").notNull(),
  category: text("category").notNull(),
  title: text("title").notNull(),
  summary: text("summary"),
  sourceUrl: text("source_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const sourceRegistry = pgTable("source_registry", {
  sourceName: text("source_name").primaryKey(),
  sourceType: text("source_type").notNull(),
  endpointOrPage: text("endpoint_or_page").notNull(),
  updateFrequency: text("update_frequency").notNull(),
  reliabilityTier: text("reliability_tier").notNull(),
  parserStatus: text("parser_status").notNull().default("unknown"),
  lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  lastErrorAt: timestamp("last_error_at", { withTimezone: true }),
  lastErrorMessage: text("last_error_message"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
