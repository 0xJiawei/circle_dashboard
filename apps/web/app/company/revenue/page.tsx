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

export default async function CompanyRevenuePage({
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
  const yoyBase = rows.length >= 5 ? rows.at(-5) : undefined;

  const revenueTrendOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.period),
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: [
      {
        name: "Reserve Income",
        type: "line",
        itemStyle: { color: "#34d399" },
        data: rows.map((item) => item.reserveIncome),
      },
      {
        name: "Other Revenue",
        type: "line",
        itemStyle: { color: "#a78bfa" },
        data: rows.map((item) => item.otherRevenue),
      },
      {
        name: "Total Revenue + Reserve",
        type: "bar",
        itemStyle: { color: "#7dd3fc" },
        data: rows.map((item) => item.totalRevenue),
      },
    ],
  };

  const mixOption: EChartsOption = {
    tooltip: { trigger: "item" },
    legend: { bottom: 0, textStyle: { color: "#475569" } },
    series: [
      {
        name: "Revenue Mix",
        type: "pie",
        radius: ["48%", "72%"],
        avoidLabelOverlap: true,
        label: { color: "#334155", formatter: "{b}: {d}%" },
        data: [
          { value: latest?.reserveIncome ?? 0, name: "Reserve Income", itemStyle: { color: "#34d399" } },
          { value: latest?.otherRevenue ?? 0, name: "Other Revenue", itemStyle: { color: "#a78bfa" } },
        ],
      },
    ],
  };

  const efficiencyOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 40, right: 30, top: 24, bottom: 30 },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.period),
      axisLabel: { color: "#64748b" },
    },
    yAxis: {
      type: "value",
      axisLabel: {
        color: "#64748b",
        formatter: "__FORMAT_PERCENT_2",
      },
    },
    series: [
      {
        name: "Reserve Efficiency",
        type: "line",
        itemStyle: { color: "#f59e0b" },
        areaStyle: { opacity: 0.2 },
        data: rows.map((item) => item.reserveEfficiency),
      },
    ],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Company / Revenue"
        description="Analyze Circle's revenue engine: reserve income, other revenue, mix composition, and unit-supply revenue efficiency."
        right={<RangeFilter value={range} />}
      />

      <KpiStrip>
        <KpiCard
          label="Reserve Income"
          value={formatMoney(latest?.reserveIncome ?? null, false)}
          delta={`QoQ ${formatPercent(growth(latest?.reserveIncome ?? null, previous?.reserveIncome ?? null))}`}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("reserve_efficiency")}
            />
          }
        />
        <KpiCard
          label="Other Revenue"
          value={formatMoney(latest?.otherRevenue ?? null, false)}
          delta={`YoY ${formatPercent(growth(latest?.otherRevenue ?? null, yoyBase?.otherRevenue ?? null))}`}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("reserve_efficiency")}
            />
          }
        />
        <KpiCard
          label="Total Revenue + Reserve"
          value={formatMoney(latest?.totalRevenue ?? null, false)}
          delta={`QoQ ${formatPercent(growth(latest?.totalRevenue ?? null, previous?.totalRevenue ?? null))}`}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("reserve_efficiency")}
            />
          }
        />
        <KpiCard
          label="Reserve Efficiency"
          value={formatPercent(latest?.reserveEfficiency ?? null, 3)}
          footer={
            <MetricMetaFooter
              sourceName="Derived analytics"
              sourceTier="TIER_3_DERIVED"
              updatedAt={latestFinancialDate}
              methodology={getMethodology("reserve_efficiency")}
            />
          }
        />
      </KpiStrip>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard
            title="Quarterly Revenue Trend"
            subtitle="Reserve income, other revenue, and total revenue + reserve income"
            sourceName="Circle IR / SEC"
            sourceUrl="https://www.circle.com/en/investors"
            sourceTier="TIER_1_OFFICIAL"
            updatedAt={latestFinancialDate}
            methodology={toDrawerProps("reserve_efficiency")}
          >
            <TerminalEChart option={revenueTrendOption} hasData={rows.length > 0} height={340} />
          </ChartCard>
        </div>
        <ChartCard
          title="Revenue Mix Donut"
          subtitle="Latest quarter composition"
          sourceName="Circle IR / SEC"
          sourceUrl="https://www.circle.com/en/investors"
          sourceTier="TIER_1_OFFICIAL"
          updatedAt={latestFinancialDate}
          methodology={toDrawerProps("reserve_efficiency")}
        >
          <TerminalEChart option={mixOption} hasData={rows.length > 0} height={340} />
        </ChartCard>
      </div>

      <ChartCard
        title="Reserve Efficiency Trend"
        subtitle="Reserve income / average Usdc in circulation"
        sourceName="Derived analytics"
        sourceTier="TIER_3_DERIVED"
        updatedAt={latestFinancialDate}
        methodology={toDrawerProps("reserve_efficiency")}
      >
        <TerminalEChart option={efficiencyOption} hasData={rows.length > 0} height={280} />
      </ChartCard>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold tracking-wide text-zinc-600">Quarterly trend table</h3>
          <a
            href="/api/company/revenue.csv"
            className="rounded border border-zinc-300 bg-white px-3 py-1 text-xs text-zinc-700 hover:border-zinc-400"
          >
            Export CSV
          </a>
        </div>
        <DataTable
          rows={rows}
          columns={[
            { key: "period", header: "Period" },
            {
              key: "reserveIncome",
              header: "Reserve Income",
              render: (row) => formatMoney(row.reserveIncome ?? null, false),
            },
            {
              key: "otherRevenue",
              header: "Other Revenue",
              render: (row) => formatMoney(row.otherRevenue ?? null, false),
            },
            {
              key: "totalRevenue",
              header: "Total Revenue + Reserve",
              render: (row) => formatMoney(row.totalRevenue ?? null, false),
            },
            {
              key: "avgUsdcCirculation",
              header: "Avg Usdc in circulation",
              render: (row) => formatMoney(row.avgUsdcCirculation ?? null, false),
            },
            {
              key: "reserveEfficiency",
              header: "Reserve Efficiency",
              render: (row) => formatPercent(row.reserveEfficiency ?? null, 3),
            },
          ]}
        />
      </section>
    </div>
  );
}
