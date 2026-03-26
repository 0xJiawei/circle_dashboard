import type { ReactNode } from "react";
import { cn } from "../lib/cn";

export interface KpiStripProps {
  children: ReactNode;
  className?: string;
}

export const KpiStrip = ({ children, className }: KpiStripProps) => {
  return <div className={cn("grid gap-3 md:grid-cols-2 xl:grid-cols-4", className)}>{children}</div>;
};
