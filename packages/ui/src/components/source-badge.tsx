import type { ReactNode } from "react";
import { Database } from "lucide-react";
import { cn } from "../lib/cn";

export interface SourceBadgeProps {
  sourceName: string;
  sourceUrl?: string | null;
  tier?: "TIER_1_OFFICIAL" | "TIER_2_THIRD_PARTY" | "TIER_3_DERIVED";
  className?: string;
  children?: ReactNode;
  compact?: boolean;
}

const tierClassMap = {
  TIER_1_OFFICIAL: "border-emerald-300 text-emerald-700 bg-emerald-50",
  TIER_2_THIRD_PARTY: "border-sky-300 text-sky-700 bg-sky-50",
  TIER_3_DERIVED: "border-amber-300 text-amber-700 bg-amber-50",
} as const;

export const SourceBadge = ({
  sourceName,
  sourceUrl,
  tier = "TIER_1_OFFICIAL",
  className,
  children,
  compact = false,
}: SourceBadgeProps) => {
  if (compact) {
    const title = `Source: ${sourceName}${sourceUrl ? ` (${sourceUrl})` : ""}`;
    const icon = (
      <span
        title={title}
        aria-label={title}
        className={cn(
          "inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-zinc-50 text-zinc-600 hover:border-zinc-400 hover:text-zinc-800",
          className,
        )}
      >
        <Database className="size-3.5" />
      </span>
    );

    if (!sourceUrl) return icon;
    return (
      <a href={sourceUrl} target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-85">
        {icon}
      </a>
    );
  }

  const content = (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-1 text-xs font-medium tracking-wide",
        tierClassMap[tier],
        className,
      )}
    >
      Source: {sourceName}
      {children ? <span className="ml-1 text-zinc-500">{children}</span> : null}
    </span>
  );

  if (!sourceUrl) return content;

  return (
    <a href={sourceUrl} target="_blank" rel="noreferrer" className="transition-opacity hover:opacity-85">
      {content}
    </a>
  );
};
