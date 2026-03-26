import { upsertSourceRegistry } from "@circle-monitor/db";

interface SourceStatusInput {
  sourceName: string;
  sourceType: string;
  endpointOrPage: string;
  updateFrequency: string;
  reliabilityTier: string;
  status: "success" | "failed" | "manual_required";
  error?: string;
}

export const reportSourceStatus = async (input: SourceStatusInput) => {
  await upsertSourceRegistry([
    {
      sourceName: input.sourceName,
      sourceType: input.sourceType,
      endpointOrPage: input.endpointOrPage,
      updateFrequency: input.updateFrequency,
      reliabilityTier: input.reliabilityTier,
      parserStatus: input.status,
      lastSuccessAt: input.status === "success" ? new Date() : undefined,
      lastErrorAt: input.status === "failed" ? new Date() : undefined,
      lastErrorMessage: input.error,
    },
  ]);
};
