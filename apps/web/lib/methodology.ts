import { METHODOLOGY_REGISTRY, type MethodologyMeta } from "@circle-monitor/db";

export const getMethodology = (metricKey: string): MethodologyMeta => {
  return (
    METHODOLOGY_REGISTRY.find((item) => item.metricKey === metricKey) ?? {
      metricKey,
      definition: "Definition is maintained in methodology registry.",
      formula: "n/a",
      interpretation: "Interpret with source context.",
      caveats: ["No registered caveats"],
      sourcePriority: ["Tier 1 official", "Tier 2 third-party", "Tier 3 derived"],
      refreshCadence: "n/a",
      metricType: "derived",
    }
  );
};
