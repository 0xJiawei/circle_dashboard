"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@circle-monitor/ui";

const NAV_ITEMS = [
  { href: "/overview", label: "Overview" },
  { href: "/company/revenue", label: "Company Revenue" },
  { href: "/company/costs", label: "Company Costs" },
  { href: "/usdc/supply", label: "Usdc Supply" },
  { href: "/usdc/chains", label: "Usdc Chains" },
  { href: "/methodology", label: "Methodology" },
] as const;

export const TerminalNav = () => {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 h-dvh border-r border-zinc-200 bg-white px-4 py-5">
      <div className="mb-6 border-b border-zinc-200 pb-4">
        <p className="text-xs uppercase tracking-[0.24em] text-zinc-500">Circle Monitor</p>
        <h1 className="mt-2 text-lg font-semibold tracking-tight text-zinc-900">Research Terminal</h1>
      </div>

      <nav className="space-y-1">
        {NAV_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "block rounded-md border px-3 py-2 text-sm transition",
                active
                  ? "border-zinc-300 bg-zinc-100 text-zinc-900"
                  : "border-transparent text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-8 rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-600">
        Dual-layer view: company fundamentals + Usdc network intelligence.
      </div>
    </aside>
  );
};
