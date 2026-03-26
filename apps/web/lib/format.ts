export const toNumber = (value: unknown): number | null => {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};

export const formatMoney = (value: number | null, compact = true): string => {
  if (value === null) return "--";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 2 : 0,
  }).format(value);
};

export const formatNumber = (value: number | null, compact = true): string => {
  if (value === null) return "--";
  return new Intl.NumberFormat("en-US", {
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: 2,
  }).format(value);
};

export const formatPercent = (value: number | null, fractionDigits = 2): string => {
  if (value === null) return "--";
  return `${(value * 100).toFixed(fractionDigits)}%`;
};
