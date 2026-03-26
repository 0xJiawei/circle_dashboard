import type { ReactNode } from "react";

export const PageHeader = ({
  title,
  description,
  right,
}: {
  title: string;
  description: string;
  right?: ReactNode;
}) => {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-4">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-zinc-600">{description}</p>
      </div>
      {right ? <div>{right}</div> : null}
    </header>
  );
};
