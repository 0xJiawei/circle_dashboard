export type SourceTier = "TIER_1_OFFICIAL" | "TIER_2_THIRD_PARTY" | "TIER_3_DERIVED";

export interface SourceMeta {
  sourceName: string;
  sourceType: "official" | "third_party" | "derived";
  sourceTier: SourceTier;
  sourceUrl: string;
  fetchedAt: string;
}

export interface RawSupplyRecord {
  date: string;
  circulatingSupply?: number;
  tokenSupply?: number;
  marketCap?: number;
  reserveValue?: number;
  price?: number;
  minted?: number;
  redeemed?: number;
  netIssuance?: number;
  source: SourceMeta;
}

export interface RawChainMetricRecord {
  date: string;
  chainRaw: string;
  contractAddress?: string;
  protocolName?: string;
  sourceHint?: "official_native" | "bridge" | "unknown";
  nativeSupply?: number;
  bridgedSupply?: number;
  totalSupply?: number;
  chainSharePct?: number;
  holders?: number;
  activeAddresses30d?: number;
  transferVolume30d?: number;
  transferCount30d?: number;
  source: SourceMeta;
}

export interface ChainRegistryRecord {
  chain: string;
  officialNative: boolean;
  contractAddress?: string;
  launchDate?: string;
  standard?: string;
  cctpSupported?: boolean;
  sourceUrl?: string;
}

export interface CircleQuarterlyReleaseCandidate {
  source: SourceMeta;
  period?: string;
  fiscalYear?: number;
  fiscalQuarter?: number;
  earningsPressReleaseUrl?: string;
  earningsPresentationUrl?: string;
  earningsWebcastUrl?: string;
  earningsTranscriptUrl?: string;
}

export interface CircleQuarterlyFinancialParseResult {
  period: string;
  fiscalYear: number;
  fiscalQuarter: number;
  reportedAt?: string;
  reserveIncome?: number;
  otherRevenue?: number;
  totalRevenueAndReserveIncome?: number;
  distributionTransactionOtherCosts?: number;
  operatingExpenses?: number;
  adjustedOperatingExpenses?: number;
  netIncome?: number;
  avgUsdcCirculation?: number;
  sourceUrl: string;
  evidence: Record<string, string>;
  missingMetrics: string[];
}

export interface NativeBridgedClassificationInput {
  chain: string;
  contractAddress?: string;
  sourceHint?: "official_native" | "bridge" | "unknown";
}

export interface NativeBridgedClassificationResult {
  chain: string;
  normalizedChain: string;
  classification: "native" | "bridged" | "unknown";
  reason: string;
  auditedBy: "registry_match" | "source_hint" | "fallback";
  matchedRegistryContract?: string;
}
