import type { EChartsOption } from "echarts";
import { ChartCard, EmptyState, InsightCard, KpiCard, KpiStrip } from "@circle-monitor/ui";
import { PageHeader } from "@/components/layout/page-header";
import { TerminalEChart } from "@/components/charts/terminal-echart";
import { RangeFilter } from "@/components/range-filter";
import { MetricMetaFooter } from "@/components/metric-meta-footer";
import { getOverviewData } from "@/lib/data";
import { formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { getMethodology } from "@/lib/methodology";
import { parseTimeRange } from "@/lib/time-range";

const colorScale = ["#2563eb", "#0f766e", "#b45309", "#dc2626", "#6366f1", "#475569", "#0ea5a4", "#92400e"];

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

export default async function OverviewPage({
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

  const data = await getOverviewData(range);

  const economicOption: EChartsOption = {
    backgroundColor: "transparent",
    textStyle: { color: "#334155" },
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 48, bottom: 30 },
    xAxis: {
      type: "category",
      data: data.companySeries.map((item) => item.period),
      axisLabel: { color: "#64748b" },
    },
    yAxis: [{ type: "value", axisLabel: { color: "#64748b" } }],
    series: [
      {
        name: "Avg Usdc circulation",
        type: "bar",
        barWidth: 24,
        itemStyle: { color: "#64748b" },
        data: data.companySeries.map((item) => item.avgUsdcCirculation),
      },
      {
        name: "Reserve Income",
        type: "line",
        smooth: false,
        itemStyle: { color: "#34d399" },
        data: data.companySeries.map((item) => item.reserveIncome),
      },
      {
        name: "Distribution Costs",
        type: "line",
        smooth: false,
        itemStyle: { color: "#f59e0b" },
        data: data.companySeries.map((item) => item.distributionCosts),
      },
    ],
  };

  const chainDates = [...new Set(data.chainSeries.map((item) => item.date))];
  const chainNames = [...new Set(data.chainSeries.map((item) => item.chain))];

  const chainCompositionOption: EChartsOption = {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: chainDates,
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: chainNames.map((chain, index) => ({
      name: chain,
      type: "line",
      stack: "supply",
      areaStyle: { opacity: 0.25 },
      lineStyle: { width: 1 },
      itemStyle: { color: colorScale[index % colorScale.length] },
      data: chainDates.map((date) => {
        const row = data.chainSeries.find((item) => item.date === date && item.chain === chain);
        return row?.totalSupply ?? 0;
      }),
    })),
  };

  const conversionByDate = chainDates.map((date) => {
    const netIssuance = data.supplySeries.find((item) => item.date === date)?.netIssuance ?? 0;
    const usage = data.chainSeries
      .filter((item) => item.date === date)
      .reduce((sum, item) => sum + (item.transferVolume30d ?? 0), 0);
    const active = data.chainSeries
      .filter((item) => item.date === date)
      .reduce((sum, item) => sum + (item.activeAddresses30d ?? 0), 0);
    return {
      date,
      netIssuance,
      usage,
      active,
    };
  });

  const conversionOption: EChartsOption = {
    backgroundColor: "transparent",
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: conversionByDate.map((item) => item.date),
      axisLabel: { color: "#64748b" },
    },
    yAxis: [{ type: "value", axisLabel: { color: "#64748b" } }],
    series: [
      {
        name: "Net Issuance",
        type: "bar",
        itemStyle: { color: "#7dd3fc" },
        data: conversionByDate.map((item) => item.netIssuance),
      },
      {
        name: "Transfer Volume (30D)",
        type: "line",
        itemStyle: { color: "#22c55e" },
        data: conversionByDate.map((item) => item.usage),
      },
      {
        name: "Active Addresses (30D)",
        type: "line",
        itemStyle: { color: "#f97316" },
        data: conversionByDate.map((item) => item.active),
      },
    ],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Overview"
        description="Get a 20-second read on Circle fundamentals and Usdc network conditions: revenue-cost structure, supply expansion quality, and chain-distribution risk."
        right={<RangeFilter value={range} />}
      />

      <KpiStrip>
        <KpiCard
          label="Usdc circulating supply"
          value={formatMoney(data.kpis.circulatingSupply)}
          footer={
            <MetricMetaFooter
              sourceName="Circle Transparency"
              sourceUrl="https://www.circle.com/transparency"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={data.metadata.supplyUpdatedAt}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Usdc market cap"
          value={formatMoney(data.kpis.marketCap)}
          footer={
            <MetricMetaFooter
              sourceName="rwa.xyz"
              sourceUrl="https://app.rwa.xyz/stablecoins"
              sourceTier="TIER_2_THIRD_PARTY"
              updatedAt={data.metadata.chainUpdatedAt}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="30D Transfer Volume"
          value={formatMoney(data.kpis.transferVolume30d)}
          footer={
            <MetricMetaFooter
              sourceName="rwa.xyz"
              sourceUrl="https://app.rwa.xyz/stablecoins"
              sourceTier="TIER_2_THIRD_PARTY"
              updatedAt={data.metadata.chainUpdatedAt}
              methodology={getMethodology("supply_to_usage_conversion")}
            />
          }
        />
        <KpiCard
          label="30D Active Addresses"
          value={formatNumber(data.kpis.activeAddresses30d)}
          footer={
            <MetricMetaFooter
              sourceName="rwa.xyz"
              sourceUrl="https://app.rwa.xyz/stablecoins"
              sourceTier="TIER_2_THIRD_PARTY"
              updatedAt={data.metadata.chainUpdatedAt}
              methodology={getMethodology("supply_to_usage_conversion")}
            />
          }
        />
        <KpiCard
          label="Latest Quarter Reserve Income"
          value={formatMoney(data.kpis.latestReserveIncome, false)}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={data.metadata.financialUpdatedAt}
              methodology={getMethodology("reserve_efficiency")}
            />
          }
        />
        <KpiCard
          label="Latest Quarter Distribution Costs"
          value={formatMoney(data.kpis.latestDistributionCosts, false)}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={data.metadata.financialUpdatedAt}
              methodology={getMethodology("cost_retention_ratio")}
            />
          }
        />
        <KpiCard
          label="Latest Quarter Net Income"
          value={formatMoney(data.kpis.latestNetIncome, false)}
          footer={
            <MetricMetaFooter
              sourceName="Circle IR / SEC"
              sourceUrl="https://www.circle.com/en/investors"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={data.metadata.financialUpdatedAt}
              methodology={getMethodology("net_margin")}
            />
          }
        />
        <KpiCard
          label="Native vs Bridged Ratio"
          value={formatPercent(data.kpis.nativeVsBridgedRatio)}
          footer={
            <MetricMetaFooter
              sourceName="Derived Analytics"
              sourceTier="TIER_3_DERIVED"
              updatedAt={data.metadata.chainUpdatedAt}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
      </KpiStrip>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          title="Circle economics vs Usdc supply"
          subtitle="Quarterly view of reserve income, distribution costs, and average Usdc circulation"
          sourceName="Circle IR / SEC"
          sourceUrl="https://www.circle.com/en/investors"
          sourceTier="TIER_1_OFFICIAL"
          updatedAt={data.metadata.financialUpdatedAt}
          methodology={toDrawerProps("reserve_efficiency")}
        >
          <TerminalEChart option={economicOption} hasData={data.companySeries.length > 0} height={340} />
        </ChartCard>

        <ChartCard
          title="Usdc network composition"
          subtitle="Stacked area by chain total supply"
          sourceName="rwa.xyz"
          sourceUrl="https://app.rwa.xyz/stablecoins"
          sourceTier="TIER_2_THIRD_PARTY"
          updatedAt={data.metadata.chainUpdatedAt}
          methodology={toDrawerProps("network_diversification_index")}
        >
          <TerminalEChart option={chainCompositionOption} hasData={data.chainSeries.length > 0} height={340} />
        </ChartCard>
      </div>

      <ChartCard
        title="Supply-to-usage conversion"
        subtitle="Net issuance versus usage proxies (transfer volume and active addresses)"
        sourceName="Derived analytics layer"
        sourceTier="TIER_3_DERIVED"
        updatedAt={data.metadata.chainUpdatedAt}
        methodology={toDrawerProps("supply_to_usage_conversion")}
      >
        <TerminalEChart option={conversionOption} hasData={conversionByDate.length > 0} height={320} />
      </ChartCard>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold tracking-wide text-zinc-600">Template insights</h3>
        {data.insights.length === 0 ? (
          <EmptyState
            title="Insights unavailable"
            body="Need at least two periods of source-synced records to generate template insights."
          />
        ) : (
          <div className="grid gap-3 xl:grid-cols-3">
            {data.insights.map((insight, index) => (
              <InsightCard key={insight} title={`Insight ${index + 1}`} body={insight} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
