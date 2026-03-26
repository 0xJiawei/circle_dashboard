import { FreshnessBadge, MethodologyDrawer, SourceBadge } from "@circle-monitor/ui";
import type { MethodologyMeta } from "@circle-monitor/db";

export const MetricMetaFooter = ({
  sourceName,
  sourceUrl,
  sourceTier,
  updatedAt,
  methodology,
}: {
  sourceName: string;
  sourceUrl?: string;
  sourceTier: "TIER_1_OFFICIAL" | "TIER_2_THIRD_PARTY" | "TIER_3_DERIVED";
  updatedAt?: string | null;
  methodology: MethodologyMeta;
}) => {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <SourceBadge sourceName={sourceName} sourceUrl={sourceUrl} tier={sourceTier} compact />
      <FreshnessBadge updatedAt={updatedAt} compact />
      <MethodologyDrawer
        title={methodology.metricKey}
        definition={methodology.definition}
        formula={methodology.formula}
        interpretation={methodology.interpretation}
        caveats={methodology.caveats}
        sourcePriority={methodology.sourcePriority}
        refreshCadence={methodology.refreshCadence}
        metricType={methodology.metricType}
        compact
      />
    </div>
  );
};
