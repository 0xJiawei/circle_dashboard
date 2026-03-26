"use client";

import ReactECharts from "echarts-for-react";
import type { EChartsOption } from "echarts";
import { EmptyState } from "@circle-monitor/ui";

const FORMATTER_TOKEN_PREFIX = "__FORMAT_PERCENT_";

const resolveFormatterToken = (token: string): ((value: number) => string) | null => {
  if (!token.startsWith(FORMATTER_TOKEN_PREFIX)) return null;
  const digitsRaw = token.replace(FORMATTER_TOKEN_PREFIX, "");
  const digits = Number(digitsRaw);
  if (!Number.isFinite(digits)) return null;
  return (value: number) => `${(value * 100).toFixed(digits)}%`;
};

const resolveOptionFormatters = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => resolveOptionFormatters(item));
  }

  if (value && typeof value === "object") {
    const next: Record<string, unknown> = {};
    for (const [key, current] of Object.entries(value as Record<string, unknown>)) {
      if (key === "formatter" && typeof current === "string") {
        const resolved = resolveFormatterToken(current);
        next[key] = resolved ?? current;
        continue;
      }
      next[key] = resolveOptionFormatters(current);
    }
    return next;
  }

  return value;
};

export const TerminalEChart = ({
  option,
  hasData,
  height = 320,
}: {
  option: EChartsOption;
  hasData: boolean;
  height?: number;
}) => {
  if (!hasData) {
    return (
      <EmptyState
        title="No chartable data"
        body="This chart requires source-synced records. Run worker jobs and refresh."
      />
    );
  }

  const resolvedOption = resolveOptionFormatters(option) as EChartsOption;

  return <ReactECharts option={resolvedOption} style={{ height, width: "100%" }} notMerge lazyUpdate />;
};
