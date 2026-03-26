import type { EChartsOption } from "echarts";
import { ChartCard, DataTable, KpiCard, KpiStrip } from "@circle-monitor/ui";
import { PageHeader } from "@/components/layout/page-header";
import { TerminalEChart } from "@/components/charts/terminal-echart";
import { RangeFilter } from "@/components/range-filter";
import { MetricMetaFooter } from "@/components/metric-meta-footer";
import { getSupplyPageData } from "@/lib/data";
import { formatMoney, formatPercent } from "@/lib/format";
import { getMethodology } from "@/lib/methodology";
import { parseTimeRange } from "@/lib/time-range";

const changeFrom = (
  rows: Array<{ date: string; circulatingSupply: number | null }>,
  days: number,
): number | null => {
  const latest = rows.at(-1)?.circulatingSupply ?? null;
  if (latest === null) return null;
  const latestDate = rows.at(-1)?.date;
  if (!latestDate) return null;

  const cutoffDate = new Date(latestDate);
  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - days);

  const base = [...rows].reverse().find((row) => new Date(row.date) <= cutoffDate)?.circulatingSupply ?? null;
  if (base === null || base === 0) return null;
  return (latest - base) / Math.abs(base);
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

export default async function UsdcSupplyPage({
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

  const [rows, fullRows] = await Promise.all([getSupplyPageData(range), getSupplyPageData("ALL")]);
  const latest = rows.at(-1);

  const supplyTrendOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.date),
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: [
      {
        name: "Circulating Supply",
        type: "line",
        itemStyle: { color: "#7dd3fc" },
        data: rows.map((item) => item.circulatingSupply),
      },
      {
        name: "Token Supply",
        type: "line",
        itemStyle: { color: "#34d399" },
        data: rows.map((item) => item.tokenSupply),
      },
      {
        name: "Market Cap",
        type: "line",
        itemStyle: { color: "#a78bfa" },
        data: rows.map((item) => item.marketCap),
      },
    ],
  };

  const issuanceOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: rows.map((item) => item.date),
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: [
      {
        name: "Minted",
        type: "bar",
        itemStyle: { color: "#22c55e" },
        data: rows.map((item) => item.minted),
      },
      {
        name: "Redeemed",
        type: "bar",
        itemStyle: { color: "#f43f5e" },
        data: rows.map((item) => item.redeemed),
      },
      {
        name: "Net Issuance",
        type: "line",
        itemStyle: { color: "#f59e0b" },
        data: rows.map((item) => item.netIssuance),
      },
    ],
  };

  const sourceUpdatedAt = latest?.date ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usdc / Supply"
        description="Track the Usdc supply layer: circulating supply, token supply, market cap, mint/redeem, and net issuance."
        right={<RangeFilter value={range} />}
      />

      <KpiStrip>
        <KpiCard
          label="Circulating Supply"
          value={formatMoney(latest?.circulatingSupply ?? null)}
          delta={`30D ${formatPercent(changeFrom(fullRows, 30))}`}
          footer={
            <MetricMetaFooter
              sourceName="Circle Transparency"
              sourceUrl="https://www.circle.com/transparency"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={sourceUpdatedAt}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Token Supply"
          value={formatMoney(latest?.tokenSupply ?? null)}
          delta={`90D ${formatPercent(changeFrom(fullRows, 90))}`}
          footer={
            <MetricMetaFooter
              sourceName="Circle Transparency"
              sourceUrl="https://www.circle.com/transparency"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={sourceUpdatedAt}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Market Cap"
          value={formatMoney(latest?.marketCap ?? null)}
          delta={`YTD ${formatPercent(changeFrom(fullRows, 365))}`}
          footer={
            <MetricMetaFooter
              sourceName="rwa.xyz"
              sourceUrl="https://app.rwa.xyz/stablecoins"
              sourceTier="TIER_2_THIRD_PARTY"
              updatedAt={sourceUpdatedAt}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Net Issuance (Latest)"
          value={formatMoney(latest?.netIssuance ?? null)}
          footer={
            <MetricMetaFooter
              sourceName="Circle Transparency"
              sourceUrl="https://www.circle.com/transparency"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={sourceUpdatedAt}
              methodology={getMethodology("supply_to_usage_conversion")}
            />
          }
        />
      </KpiStrip>

      <ChartCard
        title="Supply Trend"
        subtitle="Circulating supply, token supply, market cap"
        sourceName="Circle Transparency + rwa.xyz"
        sourceUrl="https://www.circle.com/transparency"
        sourceTier="TIER_2_THIRD_PARTY"
        updatedAt={sourceUpdatedAt}
        methodology={toDrawerProps("native_ratio")}
      >
        <TerminalEChart option={supplyTrendOption} hasData={rows.length > 0} height={340} />
      </ChartCard>

      <ChartCard
        title="Mint / Redeem / Net Issuance"
        subtitle="Daily issuance activity"
        sourceName="Circle Transparency"
        sourceUrl="https://www.circle.com/transparency"
        sourceTier="TIER_1_OFFICIAL"
        updatedAt={sourceUpdatedAt}
        methodology={toDrawerProps("supply_to_usage_conversion")}
      >
        <TerminalEChart option={issuanceOption} hasData={rows.length > 0} height={320} />
      </ChartCard>

      <DataTable
        rows={rows}
        columns={[
          { key: "date", header: "Date" },
          {
            key: "circulatingSupply",
            header: "Circulating Supply",
            render: (row) => formatMoney(row.circulatingSupply ?? null, false),
          },
          {
            key: "tokenSupply",
            header: "Token Supply",
            render: (row) => formatMoney(row.tokenSupply ?? null, false),
          },
          {
            key: "marketCap",
            header: "Market Cap",
            render: (row) => formatMoney(row.marketCap ?? null, false),
          },
          {
            key: "minted",
            header: "Minted",
            render: (row) => formatMoney(row.minted ?? null, false),
          },
          {
            key: "redeemed",
            header: "Redeemed",
            render: (row) => formatMoney(row.redeemed ?? null, false),
          },
          {
            key: "netIssuance",
            header: "Net Issuance",
            render: (row) => formatMoney(row.netIssuance ?? null, false),
          },
        ]}
      />
    </div>
  );
}
