import type { ReactNode } from "react";

export const LoadingState = ({ label = "Loading analytics data..." }: { label?: string }) => {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
      <div className="h-4 w-40 animate-pulse rounded bg-zinc-200" />
      <p className="mt-3 text-sm text-zinc-600">{label}</p>
    </div>
  );
};

export const EmptyState = ({
  title = "No data available",
  body = "No source-synced records found yet. Run ingestion jobs and refresh this page.",
  action,
}: {
  title?: string;
  body?: string;
  action?: ReactNode;
}) => {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6">
      <h4 className="text-sm font-semibold text-zinc-900">{title}</h4>
      <p className="mt-2 text-sm text-zinc-600">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
};

export const ErrorState = ({
  title = "Data loading failed",
  body,
}: {
  title?: string;
  body: string;
}) => {
  return (
    <div className="rounded-lg border border-rose-300 bg-rose-50 p-6">
      <h4 className="text-sm font-semibold text-rose-700">{title}</h4>
      <p className="mt-2 text-sm text-rose-600">{body}</p>
    </div>
  );
};
