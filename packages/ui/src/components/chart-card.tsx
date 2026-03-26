import type { ReactNode } from "react";
import { FreshnessBadge } from "./freshness-badge";
import { MethodologyDrawer, type MethodologyDrawerProps } from "./methodology-drawer";
import { SourceBadge } from "./source-badge";

export interface ChartCardProps {
  title: string;
  subtitle?: string;
  sourceName: string;
  sourceUrl?: string | null;
  updatedAt?: string | null;
  sourceTier?: "TIER_1_OFFICIAL" | "TIER_2_THIRD_PARTY" | "TIER_3_DERIVED";
  methodology: MethodologyDrawerProps;
  children: ReactNode;
}

export const ChartCard = ({
  title,
  subtitle,
  sourceName,
  sourceUrl,
  updatedAt,
  sourceTier = "TIER_2_THIRD_PARTY",
  methodology,
  children,
}: ChartCardProps) => {
  return (
    <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">{title}</h3>
          {subtitle ? <p className="mt-1 text-xs text-zinc-600">{subtitle}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SourceBadge sourceName={sourceName} sourceUrl={sourceUrl} tier={sourceTier} compact />
          <FreshnessBadge updatedAt={updatedAt} compact />
          <MethodologyDrawer {...methodology} compact />
        </div>
      </header>
      <div className="mt-4">{children}</div>
    </section>
  );
};
