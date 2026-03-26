export interface FreshnessMeta {
  updatedAt?: string | null;
  staleAfterHours: number;
}

export interface MethodologyMeta {
  metricKey: string;
  definition: string;
  formula: string;
  interpretation: string;
  caveats: string[];
  sourcePriority: string[];
  refreshCadence: string;
  metricType: "raw" | "derived" | "estimated" | "model_based";
}

export interface SourceMeta {
  sourceName: string;
  sourceUrl?: string | null;
  sourceTier: "TIER_1_OFFICIAL" | "TIER_2_THIRD_PARTY" | "TIER_3_DERIVED";
  updatedAt?: string | null;
}

export interface MetricDefinition {
  key: string;
  label: string;
  unit?: string;
  methodology: MethodologyMeta;
}
