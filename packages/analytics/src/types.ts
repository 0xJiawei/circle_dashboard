export interface GrowthInputs {
  current: number;
  previous: number;
}

export interface SupplyUsageInputs {
  netIssuanceGrowth: number;
  transferVolumeGrowth: number;
  activeAddressGrowth: number;
  volumeWeight?: number;
  addressWeight?: number;
}

export interface OverviewInsightInput {
  supplyGrowth30d?: number;
  usageGrowth30d?: number;
  distributionCostGrowthQoq?: number;
  reserveIncomeGrowthQoq?: number;
  diversificationDelta30d?: number;
}
