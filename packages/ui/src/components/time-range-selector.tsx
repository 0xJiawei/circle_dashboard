"use client";

import { cn } from "../lib/cn";

export type TimeRange = "30D" | "90D" | "1Y" | "ALL";

export interface TimeRangeSelectorProps {
  value: TimeRange;
  onChange: (value: TimeRange) => void;
  options?: TimeRange[];
}

const defaultOptions: TimeRange[] = ["30D", "90D", "1Y", "ALL"];

export const TimeRangeSelector = ({ value, onChange, options = defaultOptions }: TimeRangeSelectorProps) => {
  return (
    <div className="inline-flex rounded border border-zinc-200 bg-white p-1 shadow-sm">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          className={cn(
            "rounded px-3 py-1 text-xs font-medium tracking-wide transition",
            value === option
              ? "bg-zinc-900 text-white"
              : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900",
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
};
