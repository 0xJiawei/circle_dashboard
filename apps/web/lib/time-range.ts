import type { TimeRange } from "@circle-monitor/db";

export const TIME_RANGES: TimeRange[] = ["30D", "90D", "1Y", "ALL"];

export const parseTimeRange = (value: string | undefined): TimeRange => {
  if (!value) return "90D";
  if (TIME_RANGES.includes(value as TimeRange)) {
    return value as TimeRange;
  }
  return "90D";
};
