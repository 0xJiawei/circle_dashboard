import * as cheerio from "cheerio";
import { fetchHtml } from "../fetch/http";
import { normalizeChainName } from "../normalization/chain";
import type {
  ChainRegistryRecord,
  CircleQuarterlyFinancialParseResult,
  CircleQuarterlyReleaseCandidate,
  RawSupplyRecord,
  SourceMeta,
} from "../types";

const BILLION = 1_000_000_000;
const MILLION = 1_000_000;
const THOUSAND = 1_000;
const MONTH_NAME_PATTERN =
  "january|february|march|april|may|june|july|august|september|october|november|december";
const MONEY_VALUE_CAPTURE =
  "(" +
  "\\(?\\$\\s*\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?\\)?\\s*(?:billion|million|thousand|bn|mm|m|b)?" +
  "|" +
  "\\(?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?\\)?\\s*(?:billion|million|thousand|bn|mm|m|b)?" +
  "|" +
  "\\(?\\d+(?:\\.\\d+)?\\)?\\s*(?:billion|million|thousand|bn|mm|m|b)" +
  ")";

const toAbsoluteUrl = (href: string): string => {
  if (href.startsWith("//")) return `https:${href}`;
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  return href;
};

const parseNumber = (value?: string | null): number | undefined => {
  if (!value) return undefined;
  const normalized = value.replace(/,/g, "").replace(/\$/g, "").trim();
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const parseBillionsToUnits = (value?: string | null): number | undefined => {
  const parsed = parseNumber(value);
  if (parsed === undefined) return undefined;
  return parsed * BILLION;
};

const parseUsdcReservesFromInlineScript = (html: string): number | undefined => {
  const numeratorMatch = html.match(
    /const\s+usdcReserves\s*=\s*\(\s*([\d,.]+)\s*\/\s*1000000000\s*\)\.toFixed\(2\)/i,
  );
  if (numeratorMatch?.[1]) {
    const numerator = parseNumber(numeratorMatch[1]);
    if (typeof numerator === "number") return numerator;
  }

  const directPointMatch = html.match(/id=['"]usdc-reserves['"][^>]*data-point=['"]([\d.]+)['"]/i);
  if (directPointMatch?.[1]) {
    const billions = parseNumber(directPointMatch[1]);
    if (typeof billions === "number") return billions * BILLION;
  }

  return undefined;
};

const normalizeWhitespace = (value: string): string => value.replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();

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
  const signed = negative ? -parsed : parsed;
  return signed * scale;
};

const parseIsoDate = (value?: string | null): string | undefined => {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed.toISOString().slice(0, 10);
};

const inferFiscalFromReportedAt = (
  reportedAt?: string,
): { period?: string; fiscalYear?: number; fiscalQuarter?: number } => {
  if (!reportedAt) return {};
  const date = new Date(reportedAt);
  if (Number.isNaN(date.getTime())) return {};
  const year = date.getUTCFullYear();
  const quarter = Math.floor(date.getUTCMonth() / 3) + 1;
  return {
    period: `${year}-Q${quarter}`,
    fiscalYear: year,
    fiscalQuarter: quarter,
  };
};

const parseFinancialMetricFromText = (
  text: string,
  labelPatterns: string[],
): { value?: number; evidence?: string } => {
  for (const labelPattern of labelPatterns) {
    const forward = new RegExp(`${labelPattern}[^.]{0,160}?${MONEY_VALUE_CAPTURE}`, "i");
    const forwardMatch = text.match(forward);
    if (forwardMatch?.[1]) {
      const value = parseScaledMoney(forwardMatch[1]);
      if (typeof value === "number") {
        return { value, evidence: normalizeWhitespace(forwardMatch[0]) };
      }
    }

    const backward = new RegExp(`${MONEY_VALUE_CAPTURE}[^.]{0,80}?${labelPattern}`, "i");
    const backwardMatch = text.match(backward);
    if (backwardMatch?.[1]) {
      const value = parseScaledMoney(backwardMatch[1]);
      if (typeof value === "number") {
        return { value, evidence: normalizeWhitespace(backwardMatch[0]) };
      }
    }
  }
  return {};
};

const buildSource = (sourceUrl: string, sourceName: string): SourceMeta => ({
  sourceName,
  sourceType: "official",
  sourceTier: "TIER_1_OFFICIAL",
  sourceUrl,
  fetchedAt: new Date().toISOString(),
});

export const parseCircleTransparencySnapshot = async (sourceUrl: string): Promise<RawSupplyRecord | null> => {
  const html = await fetchHtml(sourceUrl);
  const $ = cheerio.load(html);

  const circulatingSupply = parseBillionsToUnits($("#usdc-in-circulation").attr("data-point"));
  const minted30d = parseBillionsToUnits($("#usdc-issued-30").attr("data-point"));
  const redeemed30d = parseBillionsToUnits($("#usdc-redeemed-30").attr("data-point"));
  const reserveValue = parseUsdcReservesFromInlineScript(html);

  if (
    circulatingSupply === undefined &&
    minted30d === undefined &&
    redeemed30d === undefined &&
    reserveValue === undefined
  ) {
    return null;
  }

  const minted = minted30d;
  const redeemed = redeemed30d;
  const netIssuance =
    typeof minted === "number" && typeof redeemed === "number" ? minted - redeemed : undefined;

  return {
    date: new Date().toISOString().slice(0, 10),
    circulatingSupply,
    minted,
    redeemed,
    netIssuance,
    reserveValue,
    source: buildSource(sourceUrl, "Circle Transparency"),
  };
};

export const parseCircleContractRegistryPage = async (sourceUrl: string): Promise<ChainRegistryRecord[]> => {
  const html = await fetchHtml(sourceUrl);
  const $ = cheerio.load(html);

  const mainnetTable = $("table")
    .toArray()
    .find((table) => {
      const headers = $(table)
        .find("thead th")
        .map((_idx, th) => $(th).text().trim().toLowerCase())
        .get();
      return headers.includes("blockchain") && headers.some((header) => header.includes("usdc mainnet address"));
    });

  if (!mainnetTable) return [];

  return $(mainnetTable)
    .find("tbody tr")
    .toArray()
    .map((row) => {
      const cells = $(row)
        .find("td")
        .map((_idx, cell) => $(cell).text().trim())
        .get();
      const chainRaw = cells[0] ?? "";
      const address = cells[1] ?? "";
      return {
        chain: normalizeChainName(chainRaw),
        officialNative: true,
        contractAddress: address || undefined,
        sourceUrl,
      } satisfies ChainRegistryRecord;
    })
    .filter((row) => Boolean(row.chain) && Boolean(row.contractAddress));
};

export const parseCircleInvestorsLatestQuarter = async (
  sourceUrl: string,
): Promise<CircleQuarterlyReleaseCandidate | null> => {
  const html = await fetchHtml(sourceUrl);
  const $ = cheerio.load(html);

  const links = $(".evergreen-latest-quarter-document-link")
    .toArray()
    .map((element) => {
      const href = $(element).attr("href");
      const text = $(element).find(".evergreen-latest-quarter-document-text").text().trim();
      return {
        href: href ? toAbsoluteUrl(href) : undefined,
        text,
      };
    })
    .filter((item) => Boolean(item.href));

  if (!links.length) return null;

  const findLink = (matcher: (text: string, href: string) => boolean) => {
    return links.find((item) => matcher(item.text.toLowerCase(), item.href ?? ""));
  };

  const pressRelease = findLink((text, href) => text.includes("press release") || href.includes("earnings-result"));
  const presentation = findLink((text, href) => text.includes("presentation") || href.includes("presentation"));
  const webcast = findLink((text, href) => text.includes("webcast") || href.endsWith(".mp4"));
  const transcript = findLink((text, href) => text.includes("transcript") || href.includes("transcript"));

  const quarterInfoSource = pressRelease?.href ?? presentation?.href ?? transcript?.href;
  const quarterMatch = quarterInfoSource?.match(/\/(\d{4})\/q([1-4])\//i);
  const fiscalYear = quarterMatch ? Number(quarterMatch[1]) : undefined;
  const fiscalQuarter = quarterMatch ? Number(quarterMatch[2]) : undefined;
  const period =
    typeof fiscalYear === "number" && typeof fiscalQuarter === "number"
      ? `${fiscalYear}-Q${fiscalQuarter}`
      : undefined;

  return {
    source: buildSource(sourceUrl, "Circle IR / SEC filings"),
    period,
    fiscalYear,
    fiscalQuarter,
    earningsPressReleaseUrl: pressRelease?.href,
    earningsPresentationUrl: presentation?.href,
    earningsWebcastUrl: webcast?.href,
    earningsTranscriptUrl: transcript?.href,
  };
};

export const parseCircleQuarterlyFinancials = async (
  release: CircleQuarterlyReleaseCandidate,
): Promise<CircleQuarterlyFinancialParseResult | null> => {
  const pressReleaseUrl = release.earningsPressReleaseUrl;
  if (!pressReleaseUrl) return null;

  const html = await fetchHtml(pressReleaseUrl);
  const $ = cheerio.load(html);
  const bodyText = normalizeWhitespace($("body").text());

  const reportedAt =
    parseIsoDate($("meta[property='article:published_time']").attr("content")) ??
    parseIsoDate($("meta[name='publish-date']").attr("content")) ??
    parseIsoDate($("meta[name='date']").attr("content")) ??
    parseIsoDate($("time[datetime]").first().attr("datetime")) ??
    (() => {
      const dateMatch = bodyText.match(new RegExp(`\\b(${MONTH_NAME_PATTERN})\\s+\\d{1,2},\\s+\\d{4}\\b`, "i"));
      return parseIsoDate(dateMatch?.[0]);
    })();

  const inferred = inferFiscalFromReportedAt(reportedAt);
  const fiscalYear = release.fiscalYear ?? inferred.fiscalYear;
  const fiscalQuarter = release.fiscalQuarter ?? inferred.fiscalQuarter;
  const period =
    release.period ??
    (typeof fiscalYear === "number" && typeof fiscalQuarter === "number" ? `${fiscalYear}-Q${fiscalQuarter}` : undefined);

  if (!period || typeof fiscalYear !== "number" || typeof fiscalQuarter !== "number") {
    return null;
  }

  const tableRows = $("table tr")
    .toArray()
    .map((row) =>
      $(row)
        .find("th,td")
        .toArray()
        .map((cell) => normalizeWhitespace($(cell).text()))
        .filter(Boolean),
    )
    .filter((row) => row.length >= 2);

  const extractFromTable = (aliases: string[]): { value?: number; evidence?: string } => {
    for (const row of tableRows) {
      const label = row[0].toLowerCase();
      if (!aliases.some((alias) => label.includes(alias))) continue;

      for (const cell of row.slice(1)) {
        const value = parseScaledMoney(cell);
        if (typeof value === "number") {
          return {
            value,
            evidence: normalizeWhitespace(`${row[0]}: ${cell}`),
          };
        }
      }

      const combined = row.slice(1).join(" ");
      const fallback = parseScaledMoney(combined);
      if (typeof fallback === "number") {
        return {
          value: fallback,
          evidence: normalizeWhitespace(`${row[0]}: ${combined}`),
        };
      }
    }
    return {};
  };

  const extractMetric = (aliases: string[], patterns: string[]) => {
    const fromTable = extractFromTable(aliases);
    if (typeof fromTable.value === "number") return fromTable;
    return parseFinancialMetricFromText(bodyText, patterns);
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

  const evidence: Record<string, string> = {};
  if (reserveIncome.evidence) evidence.reserveIncome = reserveIncome.evidence;
  if (otherRevenue.evidence) evidence.otherRevenue = otherRevenue.evidence;
  if (totalRevenueAndReserveIncome.evidence) evidence.totalRevenueAndReserveIncome = totalRevenueAndReserveIncome.evidence;
  if (distributionTransactionOtherCosts.evidence) {
    evidence.distributionTransactionOtherCosts = distributionTransactionOtherCosts.evidence;
  }
  if (operatingExpenses.evidence) evidence.operatingExpenses = operatingExpenses.evidence;
  if (adjustedOperatingExpenses.evidence) evidence.adjustedOperatingExpenses = adjustedOperatingExpenses.evidence;
  if (netIncome.evidence) evidence.netIncome = netIncome.evidence;
  if (avgUsdcCirculation.evidence) evidence.avgUsdcCirculation = avgUsdcCirculation.evidence;

  const metricValues: Array<[string, number | undefined]> = [
    ["reserveIncome", reserveIncome.value],
    ["otherRevenue", otherRevenue.value],
    ["totalRevenueAndReserveIncome", totalRevenueAndReserveIncome.value],
    ["distributionTransactionOtherCosts", distributionTransactionOtherCosts.value],
    ["operatingExpenses", operatingExpenses.value],
    ["adjustedOperatingExpenses", adjustedOperatingExpenses.value],
    ["netIncome", netIncome.value],
    ["avgUsdcCirculation", avgUsdcCirculation.value],
  ];

  const missingMetrics = metricValues.filter(([, value]) => typeof value !== "number").map(([metric]) => metric);

  return {
    period,
    fiscalYear,
    fiscalQuarter,
    reportedAt,
    reserveIncome: reserveIncome.value,
    otherRevenue: otherRevenue.value,
    totalRevenueAndReserveIncome: totalRevenueAndReserveIncome.value,
    distributionTransactionOtherCosts: distributionTransactionOtherCosts.value,
    operatingExpenses: operatingExpenses.value,
    adjustedOperatingExpenses: adjustedOperatingExpenses.value,
    netIncome: netIncome.value,
    avgUsdcCirculation: avgUsdcCirculation.value,
    sourceUrl: pressReleaseUrl,
    evidence,
    missingMetrics,
  };
};
