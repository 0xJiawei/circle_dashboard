import { deleteCompanyQuarterlyFinancialsNotInPeriods, upsertCompanyQuarterlyFinancials } from "@circle-monitor/db";
import {
  parseCircleQuarterlyHistoryFromSec,
  parseCircleQuarterlyFromSec,
  parseCircleInvestorsLatestQuarter,
  parseCircleQuarterlyFinancials,
} from "@circle-monitor/parsers";
import { writeParserValidationLog } from "../lib/parser-validation-log";
import { reportSourceStatus } from "../lib/source-status";

const CIRCLE_IR_URL = process.env.CIRCLE_IR_URL ?? "https://www.circle.com/en/investors";
const REQUIRED_AUTOMATION_FIELDS = [
  "reserveIncome",
  "totalRevenueAndReserveIncome",
  "distributionTransactionOtherCosts",
  "netIncome",
  "avgUsdcCirculation",
] as const;
const REQUIRED_HISTORY_FIELDS = [
  "reserveIncome",
  "totalRevenueAndReserveIncome",
  "distributionTransactionOtherCosts",
] as const;

export const quarterlyCompanySync = async () => {
  try {
    const secHistory = await parseCircleQuarterlyHistoryFromSec({ maxFilings: 40, maxQuarters: 20 });
    const secUsableRows = secHistory.filter(
      (row) => REQUIRED_HISTORY_FIELDS.every((field) => !row.missingMetrics.includes(field)),
    );

    if (secUsableRows.length >= 2) {
      const rowsToUpsert = secUsableRows.map((row) => {
        const reserveEfficiency =
          typeof row.reserveIncome === "number" &&
          typeof row.avgUsdcCirculation === "number" &&
          row.avgUsdcCirculation !== 0
            ? row.reserveIncome / row.avgUsdcCirculation
            : undefined;

        return {
          period: row.period,
          fiscalYear: row.fiscalYear,
          fiscalQuarter: row.fiscalQuarter,
          reserveIncome: row.reserveIncome?.toString(),
          otherRevenue: row.otherRevenue?.toString(),
          totalRevenueAndReserveIncome: row.totalRevenueAndReserveIncome?.toString(),
          distributionTransactionOtherCosts: row.distributionTransactionOtherCosts?.toString(),
          operatingExpenses: row.operatingExpenses?.toString(),
          adjustedOperatingExpenses: row.adjustedOperatingExpenses?.toString(),
          netIncome: row.netIncome?.toString(),
          avgUsdcCirculation: row.avgUsdcCirculation?.toString(),
          reserveEfficiency: reserveEfficiency?.toString(),
          sourceUrl: row.sourceUrl,
          reportedAt: row.reportedAt,
        };
      });

      await upsertCompanyQuarterlyFinancials(rowsToUpsert);
      const fiscalYears = secHistory.map((row) => row.fiscalYear);
      const minYear = Math.min(...fiscalYears);
      const maxYear = Math.max(...fiscalYears);
      await deleteCompanyQuarterlyFinancialsNotInPeriods(
        rowsToUpsert.map((row) => row.period),
        Number.isFinite(minYear) && Number.isFinite(maxYear) ? { min: minYear, max: maxYear } : undefined,
      );

      const manualRequiredPeriods = secHistory
        .filter((row) => REQUIRED_HISTORY_FIELDS.some((field) => row.missingMetrics.includes(field)))
        .map((row) => ({ period: row.period, missingMetrics: row.missingMetrics }));

      await reportSourceStatus({
        sourceName: "Circle IR / SEC filings",
        sourceType: "official",
        endpointOrPage: CIRCLE_IR_URL,
        updateFrequency: "quarterly",
        reliabilityTier: "TIER_1_OFFICIAL",
        status: "success",
        error:
          manualRequiredPeriods.length > 0
            ? `Some historical periods remain manual_required: ${manualRequiredPeriods
                .slice(0, 3)
                .map((item) => `${item.period}(${item.missingMetrics.join(",")})`)
                .join("; ")}`
            : undefined,
      });

      await writeParserValidationLog({
        job: "quarterly_company_sync",
        source: "Circle IR / SEC filings",
        level: manualRequiredPeriods.length > 0 ? "warn" : "info",
        message: "Quarterly history upserted from SEC filings.",
        details: {
          parseMode: "sec_filing_history",
          totalParsedPeriods: secHistory.length,
          upsertedPeriods: rowsToUpsert.length,
          manualRequiredPeriods,
          latestPeriod: rowsToUpsert.at(-1)?.period ?? null,
        },
      });

      return {
        records: rowsToUpsert.length,
        latestPeriod: rowsToUpsert.at(-1)?.period ?? null,
        parseMode: "sec_filing_history",
      };
    }

    let parseMode: "circle_ir_release" | "sec_filing" = "circle_ir_release";
    const latestQuarter = await parseCircleInvestorsLatestQuarter(CIRCLE_IR_URL);

    if (!latestQuarter) {
      const secFallback = await parseCircleQuarterlyFromSec();
      if (!secFallback) {
        await reportSourceStatus({
          sourceName: "Circle IR / SEC filings",
          sourceType: "official",
          endpointOrPage: CIRCLE_IR_URL,
          updateFrequency: "quarterly",
          reliabilityTier: "TIER_1_OFFICIAL",
          status: "manual_required",
          error:
            "Latest quarter links not found on Circle IR and SEC fallback did not yield a deterministic quarterly line-item set.",
        });

        await writeParserValidationLog({
          job: "quarterly_company_sync",
          source: "Circle IR / SEC filings",
          level: "warn",
          message: "No latest-quarter metadata parsed and SEC fallback unavailable.",
        });

        return { records: 0, note: "manual_required" };
      }

      parseMode = "sec_filing";
      const hardMissingFromSec = REQUIRED_AUTOMATION_FIELDS.filter((field) =>
        secFallback.missingMetrics.includes(field),
      );
      if (hardMissingFromSec.length > 0) {
        await reportSourceStatus({
          sourceName: "Circle IR / SEC filings",
          sourceType: "official",
          endpointOrPage: CIRCLE_IR_URL,
          updateFrequency: "quarterly",
          reliabilityTier: "TIER_1_OFFICIAL",
          status: "manual_required",
          error: `SEC fallback parsed, but required metrics are missing: ${hardMissingFromSec.join(", ")}.`,
        });

        await writeParserValidationLog({
          job: "quarterly_company_sync",
          source: "Circle IR / SEC filings",
          level: "warn",
          message: "SEC fallback parsed partially; manual completion required.",
          details: {
            sourceUrl: secFallback.sourceUrl,
            period: secFallback.period,
            missingMetrics: hardMissingFromSec,
            evidence: secFallback.evidence,
          },
        });

        return { records: 0, note: "manual_required", period: secFallback.period, missingMetrics: hardMissingFromSec };
      }

      const reserveEfficiency =
        typeof secFallback.reserveIncome === "number" &&
        typeof secFallback.avgUsdcCirculation === "number" &&
        secFallback.avgUsdcCirculation !== 0
          ? secFallback.reserveIncome / secFallback.avgUsdcCirculation
          : undefined;

      await upsertCompanyQuarterlyFinancials([
        {
          period: secFallback.period,
          fiscalYear: secFallback.fiscalYear,
          fiscalQuarter: secFallback.fiscalQuarter,
          reserveIncome: secFallback.reserveIncome?.toString(),
          otherRevenue: secFallback.otherRevenue?.toString(),
          totalRevenueAndReserveIncome: secFallback.totalRevenueAndReserveIncome?.toString(),
          distributionTransactionOtherCosts: secFallback.distributionTransactionOtherCosts?.toString(),
          operatingExpenses: secFallback.operatingExpenses?.toString(),
          adjustedOperatingExpenses: secFallback.adjustedOperatingExpenses?.toString(),
          netIncome: secFallback.netIncome?.toString(),
          avgUsdcCirculation: secFallback.avgUsdcCirculation?.toString(),
          reserveEfficiency: reserveEfficiency?.toString(),
          sourceUrl: secFallback.sourceUrl,
          reportedAt: secFallback.reportedAt,
        },
      ]);

      await reportSourceStatus({
        sourceName: "Circle IR / SEC filings",
        sourceType: "official",
        endpointOrPage: CIRCLE_IR_URL,
        updateFrequency: "quarterly",
        reliabilityTier: "TIER_1_OFFICIAL",
        status: "success",
      });

      await writeParserValidationLog({
        job: "quarterly_company_sync",
        source: "Circle IR / SEC filings",
        level: "info",
        message: "Quarterly financials upserted via SEC fallback.",
        details: {
          parseMode,
          sourceUrl: secFallback.sourceUrl,
          period: secFallback.period,
          missingMetrics: secFallback.missingMetrics,
          evidence: secFallback.evidence,
        },
      });

      return { records: 1, period: secFallback.period, parseMode };
    }

    const parsedFinancials = await parseCircleQuarterlyFinancials(latestQuarter);
    if (!parsedFinancials) {
      await reportSourceStatus({
        sourceName: "Circle IR / SEC filings",
        sourceType: "official",
        endpointOrPage: CIRCLE_IR_URL,
        updateFrequency: "quarterly",
        reliabilityTier: "TIER_1_OFFICIAL",
        status: "manual_required",
        error:
          "Latest quarter metadata exists, but fiscal period/report date could not be inferred from the linked release content.",
      });

      await writeParserValidationLog({
        job: "quarterly_company_sync",
        source: "Circle IR / SEC filings",
        level: "warn",
        message: "Quarterly release parsed but period inference failed.",
        details: {
          earningsPressReleaseUrl: latestQuarter.earningsPressReleaseUrl ?? null,
          periodFromIndex: latestQuarter.period ?? null,
        },
      });

      return { records: 0, note: "manual_required" };
    }

    let finalFinancials = parsedFinancials;
    let hardMissing = REQUIRED_AUTOMATION_FIELDS.filter((field) => finalFinancials.missingMetrics.includes(field));
    if (hardMissing.length > 0) {
      const secFallback = await parseCircleQuarterlyFromSec();
      if (secFallback) {
        const secMissing = REQUIRED_AUTOMATION_FIELDS.filter((field) => secFallback.missingMetrics.includes(field));
        if (secMissing.length < hardMissing.length) {
          finalFinancials = secFallback;
          hardMissing = secMissing;
          parseMode = "sec_filing";
        }
      }
    }

    if (hardMissing.length > 0) {
      await reportSourceStatus({
        sourceName: "Circle IR / SEC filings",
        sourceType: "official",
        endpointOrPage: CIRCLE_IR_URL,
        updateFrequency: "quarterly",
        reliabilityTier: "TIER_1_OFFICIAL",
        status: "manual_required",
        error: `Release page parsed, but required financial line items are missing: ${hardMissing.join(", ")}.`,
      });

      await writeParserValidationLog({
        job: "quarterly_company_sync",
        source: "Circle IR / SEC filings",
        level: "warn",
        message: "Quarterly line items partially parsed; manual completion required.",
        details: {
          period: finalFinancials.period,
          missingMetrics: hardMissing,
          parsedEvidence: finalFinancials.evidence,
          parseMode,
          earningsPressReleaseUrl: latestQuarter.earningsPressReleaseUrl ?? null,
        },
      });

      return { records: 0, note: "manual_required", period: finalFinancials.period, missingMetrics: hardMissing };
    }

    const reserveEfficiency =
      typeof finalFinancials.reserveIncome === "number" &&
      typeof finalFinancials.avgUsdcCirculation === "number" &&
      finalFinancials.avgUsdcCirculation !== 0
        ? finalFinancials.reserveIncome / finalFinancials.avgUsdcCirculation
        : undefined;

    await upsertCompanyQuarterlyFinancials([
      {
        period: finalFinancials.period,
        fiscalYear: finalFinancials.fiscalYear,
        fiscalQuarter: finalFinancials.fiscalQuarter,
        reserveIncome: finalFinancials.reserveIncome?.toString(),
        otherRevenue: finalFinancials.otherRevenue?.toString(),
        totalRevenueAndReserveIncome: finalFinancials.totalRevenueAndReserveIncome?.toString(),
        distributionTransactionOtherCosts: finalFinancials.distributionTransactionOtherCosts?.toString(),
        operatingExpenses: finalFinancials.operatingExpenses?.toString(),
        adjustedOperatingExpenses: finalFinancials.adjustedOperatingExpenses?.toString(),
        netIncome: finalFinancials.netIncome?.toString(),
        avgUsdcCirculation: finalFinancials.avgUsdcCirculation?.toString(),
        reserveEfficiency: reserveEfficiency?.toString(),
        sourceUrl: finalFinancials.sourceUrl,
        reportedAt: finalFinancials.reportedAt,
      },
    ]);

    await reportSourceStatus({
      sourceName: "Circle IR / SEC filings",
      sourceType: "official",
      endpointOrPage: CIRCLE_IR_URL,
      updateFrequency: "quarterly",
      reliabilityTier: "TIER_1_OFFICIAL",
      status: "success",
    });

    await writeParserValidationLog({
      job: "quarterly_company_sync",
      source: "Circle IR / SEC filings",
      level: "info",
      message: "Quarterly financial line items parsed and upserted.",
      details: {
        parseMode,
        period: finalFinancials.period,
        fiscalYear: finalFinancials.fiscalYear,
        fiscalQuarter: finalFinancials.fiscalQuarter,
        reportedAt: finalFinancials.reportedAt ?? null,
        sourceUrl: finalFinancials.sourceUrl,
        missingMetrics: finalFinancials.missingMetrics,
        evidence: finalFinancials.evidence,
      },
    });

    return {
      records: 1,
      period: finalFinancials.period,
      missingMetrics: finalFinancials.missingMetrics,
      parseMode,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await reportSourceStatus({
      sourceName: "Circle IR / SEC filings",
      sourceType: "official",
      endpointOrPage: CIRCLE_IR_URL,
      updateFrequency: "quarterly",
      reliabilityTier: "TIER_1_OFFICIAL",
      status: "failed",
      error: message,
    });

    await writeParserValidationLog({
      job: "quarterly_company_sync",
      source: "Circle IR / SEC filings",
      level: "error",
      message: "Quarterly parser failed.",
      details: { error: message },
    });

    throw error;
  }
};
