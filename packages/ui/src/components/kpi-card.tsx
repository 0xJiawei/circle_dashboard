import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export interface KpiCardProps {
  label: string;
  value: string;
  delta?: string;
  description?: string;
  flag?: "Estimated" | "Derived" | "Model-based";
  className?: string;
  footer?: ReactNode;
}

export const KpiCard = ({ label, value, delta, description, flag, className, footer }: KpiCardProps) => {
  return (
    <article className={cn("rounded-lg border border-zinc-200 bg-white p-4 shadow-sm", className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs tracking-wide text-zinc-500">{label}</p>
        {flag ? <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] text-amber-700">{flag}</span> : null}
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900">{value}</p>
      {delta ? <p className="mt-1 text-xs text-zinc-600">{delta}</p> : null}
      {description ? <p className="mt-2 text-xs text-zinc-500">{description}</p> : null}
      {footer ? <div className="mt-3 border-t border-zinc-200 pt-2">{footer}</div> : null}
    </article>
  );
};
