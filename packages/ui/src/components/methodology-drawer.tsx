"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { BookOpenText, X } from "lucide-react";
import { cn } from "../lib/cn";

export interface MethodologyDrawerProps {
  title: string;
  definition: string;
  formula: string;
  interpretation: string;
  caveats: string[];
  sourcePriority: string[];
  refreshCadence: string;
  metricType: "raw" | "derived" | "estimated" | "model_based";
  triggerClassName?: string;
  compact?: boolean;
}

export const MethodologyDrawer = ({
  title,
  definition,
  formula,
  interpretation,
  caveats,
  sourcePriority,
  refreshCadence,
  metricType,
  triggerClassName,
  compact = false,
}: MethodologyDrawerProps) => {
  const trigger = compact ? (
    <span
      title="Methodology"
      aria-label="Methodology"
      className={cn(
        "inline-flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-zinc-50 text-zinc-600 hover:border-zinc-400 hover:text-zinc-800",
        triggerClassName,
      )}
    >
      <BookOpenText className="size-3.5" />
    </span>
  ) : (
    <span
      className={cn(
        "inline-flex items-center rounded border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-700 hover:border-zinc-400",
        triggerClassName,
      )}
    >
      Methodology
    </span>
  );

  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-zinc-900/30" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-dvh w-full max-w-xl overflow-y-auto border-l border-zinc-200 bg-white p-6">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-lg font-semibold text-zinc-900">{title}</Dialog.Title>
            <Dialog.Close className="rounded border border-zinc-300 p-1 text-zinc-700 hover:border-zinc-400">
              <X className="size-4" />
            </Dialog.Close>
          </div>

          <div className="mt-5 space-y-5 text-sm text-zinc-700">
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Type</h3>
              <p className="mt-1">{metricType}</p>
            </section>
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Definition</h3>
              <p className="mt-1">{definition}</p>
            </section>
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Formula</h3>
              <p className="mt-1 rounded border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs">{formula}</p>
            </section>
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Interpretation</h3>
              <p className="mt-1">{interpretation}</p>
            </section>
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Caveats</h3>
              <ul className="mt-1 space-y-1">
                {caveats.map((item) => (
                  <li key={item} className="rounded border border-zinc-200 bg-zinc-50 px-3 py-2">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Source priority</h3>
              <ul className="mt-1 space-y-1">
                {sourcePriority.map((item) => (
                  <li key={item} className="rounded border border-zinc-200 bg-zinc-50 px-3 py-2">
                    {item}
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="text-xs font-medium tracking-wide text-zinc-500">Refresh cadence</h3>
              <p className="mt-1">{refreshCadence}</p>
            </section>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
