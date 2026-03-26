import { Clock3 } from "lucide-react";
import { cn } from "../lib/cn";

export interface FreshnessBadgeProps {
  updatedAt?: string | Date | null;
  staleAfterHours?: number;
  className?: string;
  compact?: boolean;
}

const formatDate = (date: Date): string => {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const FreshnessBadge = ({
  updatedAt,
  staleAfterHours = 24,
  className,
  compact = false,
}: FreshnessBadgeProps) => {
  if (compact) {
    let label = "Last Updated: Unknown";
    let stale = false;

    if (updatedAt) {
      const parsedCompact = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
      if (!Number.isNaN(parsedCompact.valueOf())) {
        const deltaHoursCompact = (Date.now() - parsedCompact.getTime()) / (1000 * 60 * 60);
        stale = deltaHoursCompact > staleAfterHours;
        label = `Last Updated: ${formatDate(parsedCompact)} ${stale ? "(Stale)" : "(Fresh)"}`;
      } else {
        label = "Last Updated: Invalid";
      }
    }

    return (
      <span
        title={label}
        aria-label={label}
        className={cn(
          "inline-flex h-6 w-6 items-center justify-center rounded border bg-zinc-50",
          stale ? "border-amber-300 text-amber-700" : "border-zinc-300 text-zinc-600 hover:border-zinc-400 hover:text-zinc-800",
          className,
        )}
      >
        <Clock3 className="size-3.5" />
      </span>
    );
  }

  if (!updatedAt) {
    return (
      <span className={cn("inline-flex rounded border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-600", className)}>
        Last Updated: Unknown
      </span>
    );
  }

  const parsed = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  const isValid = !Number.isNaN(parsed.valueOf());
  if (!isValid) {
    return (
      <span className={cn("inline-flex rounded border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-600", className)}>
        Last Updated: Invalid
      </span>
    );
  }

  const deltaHours = (Date.now() - parsed.getTime()) / (1000 * 60 * 60);
  const stale = deltaHours > staleAfterHours;

  return (
    <span
      className={cn(
        "inline-flex rounded border px-2 py-1 text-xs",
        stale ? "border-amber-300 bg-amber-50 text-amber-700" : "border-zinc-300 bg-zinc-50 text-zinc-700",
        className,
      )}
    >
      Last Updated: {formatDate(parsed)} {stale ? "(Stale)" : "(Fresh)"}
    </span>
  );
};
