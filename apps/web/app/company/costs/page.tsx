import type { EChartsOption } from "echarts";
import { ChartCard, DataTable, KpiCard, KpiStrip } from "@circle-monitor/ui";
import { PageHeader } from "@/components/layout/page-header";
import { TerminalEChart } from "@/components/charts/terminal-echart";
import { RangeFilter } from "@/components/range-filter";
import { MetricMetaFooter } from "@/components/metric-meta-footer";
import { getCompanyPageData, getLatestFinancialDate } from "@/lib/data";
import { formatMoney, formatPercent } from "@/lib/format";
import { getMethodology } from "@/lib/methodology";
import { parseTimeRange } from "@/lib/time-range";

const ratio = (num: number | null, den: number | null): number | null => {
  if (num === null || den === null || den === 0) return null;
  return num / den;
};

const growth = (current: number | null, previous: number | null): number | null => {
  if (current === null || previous === null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
};

const toDrawerProps = (metricKey: string) => {
  const m = getMethodology(metricKey);
  return {
    title: metricKey,
    definition: m.definition,
    formula: m.formula,
    interpretation: m.interpretation,
    caveats: m.caveats,
    sourcePriority: m.sourcePriority,
    refreshCadence: m.refreshCadence,
    metricType: m.metricType,
  } as const;
};

export default async function CompanyCostsPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedSearchParams: Record<string, string | string[] | undefined> = (await searchParams) ?? {};
  const range = parseTimeRange(
    Array.isArray(resolvedSearchParams.range)
      ? resolvedSearchParams.range[0]
      : resolvedSearchParams.range,
  );

  const [rows, latestFinancialDate] = await Promise.all([getCompanyPageData(range), getLatestFinancialDate()]);
  const latest = rows.at(-1);
  const previous = rows.at(-2);

  const costRatio = ratio(latest?.distributionCosts ?? null, latest?.totalRevenue ?? null);
  const netMargin = ratio(latest?.netIncome ?? null, latest?.totalRevenue ?? null);

  const marginTrendOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.period),
      axisLabel: { color: "#64748b" },
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#64748b",
        formatter: "__FORMAT_PERCENT_1",
      },
    },
    series: [
      {
        name: "Cost Ratio",
        type: "line",
        itemStyle: { color: "#f59e0b" },
        data: rows.map((item) => ratio(item.distributionCosts, item.totalRevenue)),
      },
      {
        name: "Net Margin",
        type: "line",
        itemStyle: { color: "#34d399" },
        data: rows.map((item) => ratio(item.netIncome, item.totalRevenue)),
      },
    ],
  };

  const waterfallOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 40, right: 30, top: 24, bottom: 30 },
    xAxis: {
      type: "category",
      data: [
        "Total Revenue",
        "Distribution Costs",
        "Operating Expenses",
        "Adjusted Operating Expenses",
        "Net Income",
      ],
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: [
      {
        type: "bar",
        data: [
          { value: latest?.totalRevenue ?? 0, itemStyle: { color: "#7dd3fc" } },
          { value: -(latest?.distributionCosts ?? 0), itemStyle: { color: "#f59e0b" } },
          { value: -(latest?.operatingExpenses ?? 0), itemStyle: { color: "#f43f5e" } },
          { value: -(latest?.adjustedOperatingExpenses ?? 0), itemStyle: { color: "#e11d48" } },
          { value: latest?.netIncome ?? 0, itemStyle: { color: "#34d399" } },
        ],
      },
    ],
  };

  const netIncomeBridgeOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 40, right: 30, top: 24, bottom: 30 },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.period),
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: [
      {
        name: "Net Income",
        type: "bar",
        data: rows.map((item) => item.netIncome),
        itemStyle: { color: "#22c55e" },
      },
    ],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company / Costs"
        description="Explain why revenue growth does not always convert to profit growth: distribution costs, operating expenses, margins, and retention."
        right={<RangeFilter value={range} />}
      />

      <KpiStrip>
        <KpiCard
          label="Distribution Costs"
          value={formatMoney(latest?.distributionCosts ?? null, false)}
          delta={`QoQ ${formatPercent(growth(latest?.distributionCosts ?? null, previous?.distributionCosts ?? null))}`}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("cost_retention_ratio")}
            />
          }
        />
        <KpiCard
          label="Operating Expenses"
          value={formatMoney(latest?.operatingExpenses ?? null, false)}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("cost_retention_ratio")}
            />
          }
        />
        <KpiCard
          label="Cost Ratio"
          value={formatPercent(costRatio)}
          footer={
            <MetricMetaFooter
              sourceName="Derived analytics"
              sourceTier="TIER_3_DERIVED"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("cost_retention_ratio")}
            />
          }
        />
        <KpiCard
          label="Net Margin"
          value={formatPercent(netMargin)}
          footer={
            <MetricMetaFooter
              sourceName="Derived analytics"
              sourceTier="TIER_3_DERIVED"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("net_margin")}
            />
          }
        />
      </KpiStrip>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          title="Cost Waterfall"
          subtitle="Latest quarter: from total revenue to net income"
          sourceName="Circle IR / SEC"
          sourceUrl="https://www.circle.com/en/investors"
          sourceTier="TIER_1_OFFICIAL"
          updatedAt={latestFinancialDate}
          methodology={toDrawerProps("cost_retention_ratio")}
        >
          <TerminalEChart option={waterfallOption} hasData={rows.length > 0} height={330} />
        </ChartCard>

        <ChartCard
          title="Margin Trend"
          subtitle="Cost ratio vs net margin"
          sourceName="Derived analytics"
          sourceTier="TIER_3_DERIVED"
          updatedAt={latestFinancialDate}
          methodology={toDrawerProps("net_margin")}
        >
          <TerminalEChart option={marginTrendOption} hasData={rows.length > 0} height={330} />
        </ChartCard>
      </div>

      <ChartCard
        title="Net Income Bridge"
        subtitle="Quarterly net income trend"
        sourceName="Circle IR / SEC"
        sourceUrl="https://www.circle.com/en/investors"
        sourceTier="TIER_1_OFFICIAL"
        updatedAt={latestFinancialDate}
        methodology={toDrawerProps("net_margin")}
      >
        <TerminalEChart option={netIncomeBridgeOption} hasData={rows.length > 0} height={300} />
      </ChartCard>

      <DataTable
        rows={rows}
        columns={[
          { key: "period", header: "Period" },
          {
            key: "distributionCosts",
            header: "Distribution Costs",
            render: (row) => formatMoney(row.distributionCosts ?? null, false),
          },
          {
            key: "operatingExpenses",
            header: "Operating Expenses",
            render: (row) => formatMoney(row.operatingExpenses ?? null, false),
          },
          {
            key: "adjustedOperatingExpenses",
            header: "Adjusted OpEx",
            render: (row) => formatMoney(row.adjustedOperatingExpenses ?? null, false),
          },
          {
            key: "netIncome",
            header: "Net Income",
            render: (row) => formatMoney(row.netIncome ?? null, false),
          },
          {
            key: "netMargin",
            header: "Net Margin",
            render: (row) => formatPercent(ratio(row.netIncome, row.totalRevenue)),
          },
        ]}
      />
    </div>
  );
}
