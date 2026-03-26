import * as cheerio from "cheerio";
import pdfParse from "pdf-parse";
import { fetchBinary, fetchHtml, fetchJson } from "../fetch/http";
import type { CircleQuarterlyFinancialParseResult } from "../types";

const BILLION = 1_000_000_000;
const MILLION = 1_000_000;
const THOUSAND = 1_000;
const MONEY_VALUE_CAPTURE =
  "(" +
  "\\(?\\$\\s*\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?\\)?\\s*(?:billion|million|thousand|bn|mm|m|b)?" +
  "|" +
  "\\(?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?\\)?\\s*(?:billion|million|thousand|bn|mm|m|b)?" +
  "|" +
  "\\(?\\d+(?:\\.\\d+)?\\)?\\s*(?:billion|million|thousand|bn|mm|m|b)" +
  ")";

interface SecCompanyTickerRow {
  cik_str?: number;
  ticker?: string;
  title?: string;
}

interface SecSubmissionsResponse {
  filings?: {
    recent?: {
      accessionNumber?: string[];
      filingDate?: string[];
      reportDate?: Array<string | null>;
      form?: string[];
      primaryDocument?: string[];
    };
  };
}

interface SecFilingCandidate {
  cik: string;
  accessionNumber: string;
  filingDate?: string;
  reportDate?: string;
  form: string;
  primaryDocument: string;
}

interface SecDirectoryIndex {
  directory?: {
    item?: Array<{
      name?: string;
      type?: string;
    }>;
  };
}

const REQUIRED_SEC_FIELDS = [
  "reserveIncome",
  "totalRevenueAndReserveIncome",
  "distributionTransactionOtherCosts",
  "netIncome",
  "avgUsdcCirculation",
] as const;

const SEC_TICKERS_URL = "https://www.sec.gov/files/company_tickers.json";
const SEC_SUBMISSIONS_URL = (cik10: string) => `https://data.sec.gov/submissions/CIK${cik10}.json`;

const INVISIBLE_CHARS_REGEX = /[\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const normalizeWhitespace = (value: string): string =>
  value.replace(INVISIBLE_CHARS_REGEX, "").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();

const MONTH_TO_QUARTER: Record<string, number> = {
  january: 1,
  february: 1,
  march: 1,
  april: 2,
  may: 2,
  june: 2,
  july: 3,
  august: 3,
  september: 3,
  october: 4,
  november: 4,
  december: 4,
};

const normalizeYearToken = (value: string): number | undefined => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return undefined;
  if (value.length === 2) return 2000 + numeric;
  if (value.length === 4) return numeric;
  return undefined;
};

const formatPeriod = (fiscalYear: number, fiscalQuarter: number) => ({
  fiscalYear,
  fiscalQuarter,
  period: `${fiscalYear}-Q${fiscalQuarter}`,
});

const listMissingMetrics = (metrics: {
  reserveIncome?: number;
  otherRevenue?: number;
  totalRevenueAndReserveIncome?: number;
  distributionTransactionOtherCosts?: number;
  operatingExpenses?: number;
  adjustedOperatingExpenses?: number;
  netIncome?: number;
  avgUsdcCirculation?: number;
}) => {
  const metricValues: Array<[string, number | undefined]> = [
    ["reserveIncome", metrics.reserveIncome],
    ["otherRevenue", metrics.otherRevenue],
    ["totalRevenueAndReserveIncome", metrics.totalRevenueAndReserveIncome],
    ["distributionTransactionOtherCosts", metrics.distributionTransactionOtherCosts],
    ["operatingExpenses", metrics.operatingExpenses],
    ["adjustedOperatingExpenses", metrics.adjustedOperatingExpenses],
    ["netIncome", metrics.netIncome],
    ["avgUsdcCirculation", metrics.avgUsdcCirculation],
  ];
  return metricValues.filter(([, value]) => typeof value !== "number").map(([name]) => name);
};

const inferQuarterFromText = (
  text: string,
): { fiscalYear: number; fiscalQuarter: number; period: string } | null => {
  const normalized = normalizeWhitespace(text).replace(/[’]/g, "'");

  const qYearPatterns: RegExp[] = [
    /\bq([1-4])\s*['-]?\s*(20\d{2}|\d{2})\b/i,
    /\b(20\d{2})\s*q([1-4])\b/i,
  ];

  for (const pattern of qYearPatterns) {
    const match = normalized.match(pattern);
    if (!match) continue;

    if (pattern === qYearPatterns[0]) {
      const fiscalQuarter = Number(match[1]);
      const fiscalYear = normalizeYearToken(match[2]);
      if (!fiscalYear) continue;
      return formatPeriod(fiscalYear, fiscalQuarter);
    }

    const fiscalYear = normalizeYearToken(match[1]);
    const fiscalQuarter = Number(match[2]);
    if (!fiscalYear) continue;
    return formatPeriod(fiscalYear, fiscalQuarter);
  }

  const endedPattern =
    /\b(?:quarter|three months)\s+ended\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},\s+(20\d{2})\b/i;
  const endedMatch = normalized.match(endedPattern);
  if (endedMatch?.[1] && endedMatch[2]) {
    const month = endedMatch[1].toLowerCase();
    const fiscalQuarter = MONTH_TO_QUARTER[month];
    const fiscalYear = Number(endedMatch[2]);
    if (fiscalQuarter && Number.isFinite(fiscalYear)) {
      return formatPeriod(fiscalYear, fiscalQuarter);
    }
  }

  return null;
};

const parseQuarterlySummaryTableRows = (
  text: string,
  sourceUrl: string,
): CircleQuarterlyFinancialParseResult[] => {
  if (!/quarterly\s*&\s*annual\s*results\s*of\s*operations/i.test(text)) return [];

  const dateMatch = text.match(
    /Three months ended[^]*?(December\s+31,\s+\d{4})\s+(September\s+30,\s+\d{4})\s+(June\s+30,\s+\d{4})\s+(March\s+31,\s+\d{4})\s+(December\s+31,\s+\d{4})/i,
  );
  if (!dateMatch) return [];

  const parseMillions = (value: string): number | undefined => {
    const numeric = Number(value.replace(/[^\d.-]/g, ""));
    if (!Number.isFinite(numeric)) return undefined;
    return numeric * MILLION;
  };

  const parseFiveValues = (regex: RegExp): Array<number | undefined> | null => {
    const match = text.match(regex);
    if (!match) return null;
    return match.slice(1, 6).map((value) => parseMillions(value));
  };

  const reserveIncomeValues = parseFiveValues(
    /Reserve Income[^$]{0,80}\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)/i,
  );
  const totalRevenueValues = parseFiveValues(
    /Total Revenue and[^$]{0,120}Reserve Income[^$]{0,80}\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)/i,
  );
  const distributionValues = parseFiveValues(
    /Total Distribution,[^$]{0,120}Other[^$]{0,120}Costs[^$]{0,80}\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)\s*\$\s*([\d,]+)/i,
  );
  const otherRevenueValues = parseFiveValues(
    /Other Revenue[^0-9]{0,80}([0-9,]+)\s+([0-9,]+)\s+([0-9,]+)\s+([0-9,]+)\s+([0-9,]+)\s+Total Revenue and/i,
  );

  if (!reserveIncomeValues || !totalRevenueValues || !distributionValues) return [];

  const dates = dateMatch.slice(1, 6);
  const rows: CircleQuarterlyFinancialParseResult[] = [];

  for (let index = 0; index < dates.length; index += 1) {
    const dateLabel = dates[index];
    const inferred = inferQuarterFromDate(dateLabel);
    if (!inferred.period || typeof inferred.fiscalYear !== "number" || typeof inferred.fiscalQuarter !== "number") continue;

    const reserveIncome = sanitizeFinancialMetric("reserveIncome", reserveIncomeValues[index]);
    const otherRevenue = sanitizeFinancialMetric("otherRevenue", otherRevenueValues?.[index]);
    const totalRevenueAndReserveIncome = sanitizeFinancialMetric("totalRevenueAndReserveIncome", totalRevenueValues[index]);
    const distributionTransactionOtherCosts = sanitizeFinancialMetric(
      "distributionTransactionOtherCosts",
      distributionValues[index],
    );

    const reportedAt = parseIsoDate(dateLabel);
    const evidence = {
      reserveIncome: `Quarterly summary table (${dateLabel})`,
      totalRevenueAndReserveIncome: `Quarterly summary table (${dateLabel})`,
      distributionTransactionOtherCosts: `Quarterly summary table (${dateLabel})`,
    } as Record<string, string>;
    if (typeof otherRevenue === "number") {
      evidence.otherRevenue = `Quarterly summary table (${dateLabel})`;
    }

    rows.push({
      period: inferred.period,
      fiscalYear: inferred.fiscalYear,
      fiscalQuarter: inferred.fiscalQuarter,
      reportedAt,
      reserveIncome,
      otherRevenue,
      totalRevenueAndReserveIncome,
      distributionTransactionOtherCosts,
      operatingExpenses: undefined,
      adjustedOperatingExpenses: undefined,
      netIncome: undefined,
      avgUsdcCirculation: undefined,
      sourceUrl,
      evidence,
      missingMetrics: listMissingMetrics({
        reserveIncome,
        otherRevenue,
        totalRevenueAndReserveIncome,
        distributionTransactionOtherCosts,
        operatingExpenses: undefined,
        adjustedOperatingExpenses: undefined,
        netIncome: undefined,
        avgUsdcCirculation: undefined,
      }),
    });
  }

  return rows;
};

const inferQuarterFromDate = (value?: string) => {
  if (!value) return {};
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return {};
  const year = date.getUTCFullYear();
  const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
  return { fiscalYear: year, fiscalQuarter: quarter, period: `${year}-Q${quarter}` };
};

const parseIsoDate = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().slice(0, 10);
};

const formatCik10 = (cik: string | number): string => String(cik).replace(/\D/g, "").padStart(10, "0");

const parseScaledMoney = (value?: string | null): number | undefined => {
  if (!value) return undefined;
  const trimmed = value.trim();
  const negative = trimmed.includes("(") && trimmed.includes(")");
  const compact = trimmed.replace(/[\s,$()]/g, "").toLowerCase();
  if (!compact) return undefined;

  let scale = 1;
  let numeric = compact;
  if (numeric.endsWith("billion")) {
    scale = BILLION;
    numeric = numeric.slice(0, -"billion".length);
  } else if (numeric.endsWith("million")) {
    scale = MILLION;
    numeric = numeric.slice(0, -"million".length);
  } else if (numeric.endsWith("thousand")) {
    scale = THOUSAND;
    numeric = numeric.slice(0, -"thousand".length);
  } else if (numeric.endsWith("bn")) {
    scale = BILLION;
    numeric = numeric.slice(0, -2);
  } else if (numeric.endsWith("mm")) {
    scale = MILLION;
    numeric = numeric.slice(0, -2);
  } else if (numeric.endsWith("m")) {
    scale = MILLION;
    numeric = numeric.slice(0, -1);
  } else if (numeric.endsWith("b")) {
    scale = BILLION;
    numeric = numeric.slice(0, -1);
  }

  const parsed = Number(numeric.replace(/,/g, ""));
  if (!Number.isFinite(parsed)) return undefined;
  return (negative ? -parsed : parsed) * scale;
};

const parseMetricFromText = (text: string, labelPatterns: string[]): { value?: number; evidence?: string } => {
  for (const labelPattern of labelPatterns) {
    const forward = new RegExp(`${labelPattern}[^.]{0,180}?${MONEY_VALUE_CAPTURE}`, "i");
    const forwardMatch = text.match(forward);
    if (forwardMatch?.[1]) {
      const value = parseScaledMoney(forwardMatch[1]);
      if (typeof value === "number") return { value, evidence: normalizeWhitespace(forwardMatch[0]) };
    }

    const backward = new RegExp(`${MONEY_VALUE_CAPTURE}[^.]{0,100}?${labelPattern}`, "i");
    const backwardMatch = text.match(backward);
    if (backwardMatch?.[1]) {
      const value = parseScaledMoney(backwardMatch[1]);
      if (typeof value === "number") return { value, evidence: normalizeWhitespace(backwardMatch[0]) };
    }
  }
  return {};
};

const sanitizeFinancialMetric = (
  metric:
    | "reserveIncome"
    | "otherRevenue"
    | "totalRevenueAndReserveIncome"
    | "distributionTransactionOtherCosts"
    | "operatingExpenses"
    | "adjustedOperatingExpenses"
    | "netIncome"
    | "avgUsdcCirculation",
  value?: number,
): number | undefined => {
  if (typeof value !== "number") return undefined;
  const absolute = Math.abs(value);
  if (!Number.isFinite(absolute)) return undefined;

  if (metric === "avgUsdcCirculation") {
    return absolute >= 1_000_000_000 ? value : undefined;
  }

  return absolute >= 100_000 ? value : undefined;
};

const parseMetricFromTableRows = (
  tableRows: string[][],
  aliases: string[],
): { value?: number; evidence?: string } => {
  for (const row of tableRows) {
    const label = row[0]?.toLowerCase() ?? "";
    if (!aliases.some((alias) => label.includes(alias))) continue;

    for (const cell of row.slice(1)) {
      const value = parseScaledMoney(cell);
      if (typeof value === "number") {
        return { value, evidence: normalizeWhitespace(`${row[0]}: ${cell}`) };
      }
    }

    const combined = row.slice(1).join(" ");
    const fallback = parseScaledMoney(combined);
    if (typeof fallback === "number") {
      return { value: fallback, evidence: normalizeWhitespace(`${row[0]}: ${combined}`) };
    }
  }
  return {};
};

const buildDocumentCandidates = async (filing: SecFilingCandidate, secUserAgent: string): Promise<string[]> => {
  const cikNoZero = String(Number(filing.cik));
  const accessionNoDash = filing.accessionNumber.replace(/-/g, "");
  const base = `https://www.sec.gov/Archives/edgar/data/${cikNoZero}/${accessionNoDash}`;
  const candidates: string[] = [];

  if (filing.primaryDocument) {
    candidates.push(`${base}/${filing.primaryDocument}`);
  }

  try {
    const index = await fetchJson<SecDirectoryIndex>(`${base}/index.json`, {
      headers: { "user-agent": secUserAgent },
    });
    const items = index.directory?.item ?? [];
    for (const item of items) {
      const name = item.name ?? "";
      const lowered = name.toLowerCase();
      if (!lowered) continue;
      const isCandidateDoc =
        lowered.includes("ex99") ||
        lowered.includes("earnings") ||
        lowered.includes("press") ||
        lowered.endsWith(".htm") ||
        lowered.endsWith(".html") ||
        lowered.endsWith(".pdf");
      if (!isCandidateDoc) continue;
      candidates.push(`${base}/${name}`);
    }
  } catch {
    // SEC directory index can fail for specific filings; primary document fallback remains available.
  }

  return [...new Set(candidates)];
};

const parseQuarterlyMetricsFromDocument = async (
  url: string,
): Promise<{
  metrics: Omit<CircleQuarterlyFinancialParseResult, "period" | "fiscalYear" | "fiscalQuarter" | "sourceUrl" | "missingMetrics">;
  missingMetrics: string[];
  inferredPeriod: { fiscalYear: number; fiscalQuarter: number; period: string } | null;
  quarterlySummaryRows: CircleQuarterlyFinancialParseResult[];
} | null> => {
  let text = "";
  let tableRows: string[][] = [];

  if (url.toLowerCase().endsWith(".pdf")) {
    const file = await fetchBinary(url);
    const parsed = await pdfParse(file);
    text = normalizeWhitespace(parsed.text ?? "");
  } else {
    const html = await fetchHtml(url);
    const $ = cheerio.load(html);
    text = normalizeWhitespace($("body").text());
    tableRows = $("table tr")
      .toArray()
      .map((row) =>
        $(row)
          .find("th,td")
          .toArray()
          .map((cell) => normalizeWhitespace($(cell).text()))
          .filter(Boolean),
      )
      .filter((row) => row.length >= 2);
  }

  if (!text) return null;

  const extractMetric = (aliases: string[], patterns: string[]) => {
    const fromTable = parseMetricFromTableRows(tableRows, aliases);
    if (typeof fromTable.value === "number") return fromTable;
    return parseMetricFromText(text, patterns);
  };

  const reserveIncome = extractMetric(["reserve income"], ["reserve\\s+income"]);
  const otherRevenue = extractMetric(["other revenue"], ["other\\s+revenue"]);
  const totalRevenueAndReserveIncome = extractMetric(
    ["total revenue and reserve income", "total revenue + reserve income", "total revenue & reserve income"],
    ["total\\s+revenue\\s*(?:and|\\+|&)\\s*reserve\\s+income"],
  );
  const distributionTransactionOtherCosts = extractMetric(
    ["distribution, transaction, and other costs", "distribution transaction other costs", "distribution costs"],
    ["distribution(?:,\\s*transaction,?)?\\s*(?:and\\s*)?other\\s+costs", "distribution\\s+costs"],
  );
  const operatingExpenses = extractMetric(["operating expenses"], ["operating\\s+expenses"]);
  const adjustedOperatingExpenses = extractMetric(
    ["adjusted operating expenses", "adjusted op-ex", "adjusted opex"],
    ["adjusted\\s+operating\\s+expenses", "adjusted\\s+op(?:-|\\s*)?ex"],
  );
  const netIncome = extractMetric(["net income"], ["net\\s+income"]);
  const avgUsdcCirculation = extractMetric(
    ["average usdc in circulation", "avg usdc in circulation", "average usdc circulation"],
    ["average\\s+usdc\\s+in\\s+circulation", "avg\\.?\\s+usdc\\s+in\\s+circulation"],
  );

  const documentScale = /\bin thousands\b/i.test(text)
    ? THOUSAND
    : /\bin millions\b/i.test(text)
      ? MILLION
      : 1;
  const applyDocumentScale = (value?: number) => {
    if (typeof value !== "number") return undefined;
    if (documentScale === 1) return value;
    return Math.abs(value) < 10_000_000 ? value * documentScale : value;
  };

  const reserveIncomeValue = sanitizeFinancialMetric("reserveIncome", applyDocumentScale(reserveIncome.value));
  const otherRevenueValue = sanitizeFinancialMetric("otherRevenue", applyDocumentScale(otherRevenue.value));
  const totalRevenueAndReserveIncomeValue = sanitizeFinancialMetric(
    "totalRevenueAndReserveIncome",
    applyDocumentScale(totalRevenueAndReserveIncome.value),
  );
  const distributionTransactionOtherCostsValue = sanitizeFinancialMetric(
    "distributionTransactionOtherCosts",
    applyDocumentScale(distributionTransactionOtherCosts.value),
  );
  const operatingExpensesValue = sanitizeFinancialMetric("operatingExpenses", applyDocumentScale(operatingExpenses.value));
  const adjustedOperatingExpensesValue = sanitizeFinancialMetric(
    "adjustedOperatingExpenses",
    applyDocumentScale(adjustedOperatingExpenses.value),
  );
  const netIncomeValue = sanitizeFinancialMetric("netIncome", applyDocumentScale(netIncome.value));
  const avgUsdcCirculationValue = sanitizeFinancialMetric(
    "avgUsdcCirculation",
    applyDocumentScale(avgUsdcCirculation.value),
  );

  const evidence: Record<string, string> = {};
  if (reserveIncome.evidence) evidence.reserveIncome = reserveIncome.evidence;
  if (otherRevenue.evidence) evidence.otherRevenue = otherRevenue.evidence;
  if (totalRevenueAndReserveIncome.evidence) evidence.totalRevenueAndReserveIncome = totalRevenueAndReserveIncome.evidence;
  if (distributionTransactionOtherCosts.evidence) evidence.distributionTransactionOtherCosts = distributionTransactionOtherCosts.evidence;
  if (operatingExpenses.evidence) evidence.operatingExpenses = operatingExpenses.evidence;
  if (adjustedOperatingExpenses.evidence) evidence.adjustedOperatingExpenses = adjustedOperatingExpenses.evidence;
  if (netIncome.evidence) evidence.netIncome = netIncome.evidence;
  if (avgUsdcCirculation.evidence) evidence.avgUsdcCirculation = avgUsdcCirculation.evidence;

  const missingMetrics = listMissingMetrics({
    reserveIncome: reserveIncomeValue,
    otherRevenue: otherRevenueValue,
    totalRevenueAndReserveIncome: totalRevenueAndReserveIncomeValue,
    distributionTransactionOtherCosts: distributionTransactionOtherCostsValue,
    operatingExpenses: operatingExpensesValue,
    adjustedOperatingExpenses: adjustedOperatingExpensesValue,
    netIncome: netIncomeValue,
    avgUsdcCirculation: avgUsdcCirculationValue,
  });
  const inferredPeriod = inferQuarterFromText(
    `${Object.values(evidence).join(" ")} ${text.slice(0, 6000)}`,
  );
  const quarterlySummaryRows = parseQuarterlySummaryTableRows(text, url);

  return {
    metrics: {
      reportedAt: undefined,
      reserveIncome: reserveIncomeValue,
      otherRevenue: otherRevenueValue,
      totalRevenueAndReserveIncome: totalRevenueAndReserveIncomeValue,
      distributionTransactionOtherCosts: distributionTransactionOtherCostsValue,
      operatingExpenses: operatingExpensesValue,
      adjustedOperatingExpenses: adjustedOperatingExpensesValue,
      netIncome: netIncomeValue,
      avgUsdcCirculation: avgUsdcCirculationValue,
      evidence,
    },
    missingMetrics,
    inferredPeriod,
    quarterlySummaryRows,
  };
};

const getSecUserAgent = () =>
  process.env.SEC_USER_AGENT ??
  `${process.env.FETCH_USER_AGENT ?? "CircleMonitorBot/0.1"} (circle-monitor data pipeline)`;

const resolveCircleCik10 = async (secUserAgent: string): Promise<string | null> => {
  const configuredCik = process.env.CIRCLE_SEC_CIK;
  if (configuredCik) return formatCik10(configuredCik);

  const tickers = await fetchJson<Record<string, SecCompanyTickerRow>>(SEC_TICKERS_URL, {
    headers: { "user-agent": secUserAgent },
  });
  const rows = Object.values(tickers);
  const byName = rows.find((row) => (row.title ?? "").toLowerCase().includes("circle internet"));
  const fallback = rows.find((row) => (row.title ?? "").toLowerCase().includes("circle"));
  const selected = byName ?? fallback;
  if (!selected?.cik_str) return null;
  return formatCik10(selected.cik_str);
};

const buildQuarterlyCandidate = (
  filing: SecFilingCandidate,
  docUrl: string,
  parsed: {
    metrics: Omit<CircleQuarterlyFinancialParseResult, "period" | "fiscalYear" | "fiscalQuarter" | "sourceUrl" | "missingMetrics">;
    missingMetrics: string[];
    inferredPeriod: { fiscalYear: number; fiscalQuarter: number; period: string } | null;
    quarterlySummaryRows: CircleQuarterlyFinancialParseResult[];
  },
): CircleQuarterlyFinancialParseResult | null => {
  const inferred = parsed.inferredPeriod ?? inferQuarterFromDate(filing.reportDate ?? filing.filingDate);
  if (!inferred.period || typeof inferred.fiscalYear !== "number" || typeof inferred.fiscalQuarter !== "number") {
    return null;
  }

  return {
    period: inferred.period,
    fiscalYear: inferred.fiscalYear,
    fiscalQuarter: inferred.fiscalQuarter,
    reportedAt: filing.reportDate ?? filing.filingDate,
    reserveIncome: parsed.metrics.reserveIncome,
    otherRevenue: parsed.metrics.otherRevenue,
    totalRevenueAndReserveIncome: parsed.metrics.totalRevenueAndReserveIncome,
    distributionTransactionOtherCosts: parsed.metrics.distributionTransactionOtherCosts,
    operatingExpenses: parsed.metrics.operatingExpenses,
    adjustedOperatingExpenses: parsed.metrics.adjustedOperatingExpenses,
    netIncome: parsed.metrics.netIncome,
    avgUsdcCirculation: parsed.metrics.avgUsdcCirculation,
    sourceUrl: docUrl,
    evidence: parsed.metrics.evidence,
    missingMetrics: parsed.missingMetrics,
  };
};

const countRequiredMissing = (result: CircleQuarterlyFinancialParseResult) =>
  REQUIRED_SEC_FIELDS.filter((field) => result.missingMetrics.includes(field)).length;

const chooseBetterCandidate = (
  current: CircleQuarterlyFinancialParseResult | null,
  next: CircleQuarterlyFinancialParseResult,
) => {
  if (!current) return next;

  const currentRequiredMissing = countRequiredMissing(current);
  const nextRequiredMissing = countRequiredMissing(next);
  if (nextRequiredMissing < currentRequiredMissing) return next;
  if (nextRequiredMissing > currentRequiredMissing) return current;

  if (next.missingMetrics.length < current.missingMetrics.length) return next;
  if (next.missingMetrics.length > current.missingMetrics.length) return current;

  const currentReportedAt = current.reportedAt ?? "";
  const nextReportedAt = next.reportedAt ?? "";
  if (nextReportedAt > currentReportedAt) return next;

  return current;
};

export const parseCircleQuarterlyHistoryFromSec = async ({
  maxFilings = 36,
  maxQuarters = 20,
}: {
  maxFilings?: number;
  maxQuarters?: number;
} = {}): Promise<CircleQuarterlyFinancialParseResult[]> => {
  const secUserAgent =
    getSecUserAgent();
  const cik10 = await resolveCircleCik10(secUserAgent);
  if (!cik10) return [];

  const submissions = await fetchJson<SecSubmissionsResponse>(SEC_SUBMISSIONS_URL(cik10), {
    headers: { "user-agent": secUserAgent },
  });
  const recent = submissions.filings?.recent;
  if (!recent?.accessionNumber?.length) return [];

  const filingCandidates: SecFilingCandidate[] = recent.accessionNumber
    .map((accessionNumber, index) => ({
      cik: cik10,
      accessionNumber,
      filingDate: recent.filingDate?.[index] ?? undefined,
      reportDate: recent.reportDate?.[index] ?? undefined,
      form: recent.form?.[index] ?? "",
      primaryDocument: recent.primaryDocument?.[index] ?? "",
    }))
    .filter((item) => ["10-Q", "10-K", "8-K"].includes(item.form))
    .sort((a, b) => (b.filingDate ?? "").localeCompare(a.filingDate ?? ""))
    .slice(0, maxFilings);

  const byPeriod = new Map<string, CircleQuarterlyFinancialParseResult>();
  const quarterlySummaryByPeriod = new Map<string, CircleQuarterlyFinancialParseResult>();

  for (const filing of filingCandidates) {
    const docs = await buildDocumentCandidates(filing, secUserAgent);
    for (const docUrl of docs) {
      const parsed = await parseQuarterlyMetricsFromDocument(docUrl).catch(() => null);
      if (!parsed) continue;

      const candidate = buildQuarterlyCandidate(filing, docUrl, parsed);
      if (candidate) {
        const existing = byPeriod.get(candidate.period) ?? null;
        byPeriod.set(candidate.period, chooseBetterCandidate(existing, candidate));
      }

      for (const summaryRow of parsed.quarterlySummaryRows) {
        quarterlySummaryByPeriod.set(summaryRow.period, summaryRow);
      }
    }

    if (byPeriod.size >= maxQuarters) break;
  }

  for (const [period, summaryRow] of quarterlySummaryByPeriod.entries()) {
    const existing = byPeriod.get(period);
    if (!existing) {
      byPeriod.set(period, summaryRow);
      continue;
    }

    const merged: CircleQuarterlyFinancialParseResult = {
      ...existing,
      reserveIncome: summaryRow.reserveIncome ?? existing.reserveIncome,
      otherRevenue: summaryRow.otherRevenue ?? existing.otherRevenue,
      totalRevenueAndReserveIncome:
        summaryRow.totalRevenueAndReserveIncome ?? existing.totalRevenueAndReserveIncome,
      distributionTransactionOtherCosts:
        summaryRow.distributionTransactionOtherCosts ?? existing.distributionTransactionOtherCosts,
      sourceUrl: summaryRow.sourceUrl || existing.sourceUrl,
      evidence: {
        ...existing.evidence,
        ...summaryRow.evidence,
      },
      missingMetrics: listMissingMetrics({
        reserveIncome: summaryRow.reserveIncome ?? existing.reserveIncome,
        otherRevenue: summaryRow.otherRevenue ?? existing.otherRevenue,
        totalRevenueAndReserveIncome:
          summaryRow.totalRevenueAndReserveIncome ?? existing.totalRevenueAndReserveIncome,
        distributionTransactionOtherCosts:
          summaryRow.distributionTransactionOtherCosts ?? existing.distributionTransactionOtherCosts,
        operatingExpenses: existing.operatingExpenses,
        adjustedOperatingExpenses: existing.adjustedOperatingExpenses,
        netIncome: existing.netIncome,
        avgUsdcCirculation: existing.avgUsdcCirculation,
      }),
    };

    byPeriod.set(period, merged);
  }

  return [...byPeriod.values()]
    .sort((a, b) => (a.reportedAt ?? "").localeCompare(b.reportedAt ?? ""));
};

export const parseCircleQuarterlyFromSec = async (): Promise<CircleQuarterlyFinancialParseResult | null> => {
  const history = await parseCircleQuarterlyHistoryFromSec({ maxFilings: 24, maxQuarters: 8 });
  if (!history.length) return null;
  return history.at(-1) ?? null;
};
