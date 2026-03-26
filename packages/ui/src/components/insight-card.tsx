export interface InsightCardProps {
  title: string;
  body: string;
}

export const InsightCard = ({ title, body }: InsightCardProps) => {
  return (
    <article className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
      <h4 className="text-sm font-semibold text-zinc-900">{title}</h4>
      <p className="mt-2 text-sm leading-relaxed text-zinc-700">{body}</p>
    </article>
  );
};
