import type { EChartsOption } from "echarts";
import { networkDiversificationIndex, nativeRatio } from "@circle-monitor/analytics";
import { ChartCard, DataTable, KpiCard, KpiStrip } from "@circle-monitor/ui";
import { PageHeader } from "@/components/layout/page-header";
import { TerminalEChart } from "@/components/charts/terminal-echart";
import { RangeFilter } from "@/components/range-filter";
import { MetricMetaFooter } from "@/components/metric-meta-footer";
import { getChainsPageData } from "@/lib/data";
import { formatMoney, formatPercent } from "@/lib/format";
import { getMethodology } from "@/lib/methodology";
import { parseTimeRange } from "@/lib/time-range";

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

export default async function UsdcChainsPage({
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

  const rows = await getChainsPageData(range);
  const dates = [...new Set(rows.map((item) => item.date))].sort();
  const chains = [...new Set(rows.map((item) => item.chain))];

  const latestDate = dates.at(-1);
  const firstDate = dates[0];
  const latestRows = rows.filter((item) => item.date === latestDate);
  const firstRows = rows.filter((item) => item.date === firstDate);

  const latestTotal = latestRows.reduce((sum, row) => sum + (row.totalSupply ?? 0), 0);
  const latestNative = latestRows.reduce((sum, row) => sum + (row.nativeSupply ?? 0), 0);
  const latestBridged = latestRows.reduce((sum, row) => sum + (row.bridgedSupply ?? 0), 0);

  const latestShares = latestRows
    .map((row) => {
      if (row.chainSharePct !== null) return row.chainSharePct / 100;
      if (!latestTotal) return 0;
      return (row.totalSupply ?? 0) / latestTotal;
    })
    .filter((value) => Number.isFinite(value));

  const diversification = networkDiversificationIndex(latestShares);
  const nativeRatioValue = nativeRatio(latestNative, latestTotal);

  const shareMovers = chains
    .map((chain) => {
      const latest = latestRows.find((row) => row.chain === chain);
      const first = firstRows.find((row) => row.chain === chain);
      const latestShare =
        latest?.chainSharePct !== null && latest?.chainSharePct !== undefined
          ? latest.chainSharePct / 100
          : latestTotal
            ? (latest?.totalSupply ?? 0) / latestTotal
            : 0;
      const firstTotal = firstRows.reduce((sum, row) => sum + (row.totalSupply ?? 0), 0);
      const firstShare =
        first?.chainSharePct !== null && first?.chainSharePct !== undefined
          ? first.chainSharePct / 100
          : firstTotal
            ? (first?.totalSupply ?? 0) / firstTotal
            : 0;
      return {
        chain,
        latestShare,
        delta: latestShare - firstShare,
        nativeSupply: latest?.nativeSupply ?? 0,
        bridgedSupply: latest?.bridgedSupply ?? 0,
        totalSupply: latest?.totalSupply ?? 0,
      };
    })
    .sort((a, b) => b.delta - a.delta);

  const areaOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    legend: { top: 0, textStyle: { color: "#475569" } },
    grid: { left: 40, right: 30, top: 50, bottom: 30 },
    xAxis: {
      type: "category",
      data: dates,
      axisLabel: { color: "#64748b" },
    },
    yAxis: { type: "value", axisLabel: { color: "#64748b" } },
    series: [
      {
        name: "Native Supply",
        type: "line",
        stack: "total",
        areaStyle: { opacity: 0.25 },
        itemStyle: { color: "#22c55e" },
        data: dates.map((date) =>
          rows
            .filter((row) => row.date === date)
            .reduce((sum, row) => sum + (row.nativeSupply ?? 0), 0),
        ),
      },
      {
        name: "Bridged Supply",
        type: "line",
        stack: "total",
        areaStyle: { opacity: 0.2 },
        itemStyle: { color: "#f97316" },
        data: dates.map((date) =>
          rows
            .filter((row) => row.date === date)
            .reduce((sum, row) => sum + (row.bridgedSupply ?? 0), 0),
        ),
      },
    ],
  };

  const treemapOption: EChartsOption = {
    tooltip: { formatter: "{b}: {c}" },
    series: [
      {
        type: "treemap",
        roam: false,
        breadcrumb: { show: false },
        label: { color: "#334155" },
        data: latestRows.map((row) => ({
          name: row.chain,
          value: row.totalSupply ?? 0,
        })),
      },
    ],
  };

  const rankingOption: EChartsOption = {
    tooltip: { trigger: "axis" },
    grid: { left: 80, right: 30, top: 24, bottom: 30 },
    xAxis: {
      type: "value",
      axisLabel: {
        color: "#64748b",
        formatter: "__FORMAT_PERCENT_1",
      },
    },
    yAxis: {
      type: "category",
      data: shareMovers.slice(0, 8).map((item) => item.chain),
      axisLabel: { color: "#475569" },
    },
    series: [
      {
        type: "bar",
        itemStyle: { color: "#7dd3fc" },
        data: shareMovers.slice(0, 8).map((item) => item.latestShare),
      },
    ],
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Usdc / Chains"
        description="Break down Usdc multichain distribution by chain, strictly separate native and bridged supply, and assess concentration risk."
        right={<RangeFilter value={range} />}
      />

      <KpiStrip>
        <KpiCard
          label="Native Supply"
          value={formatMoney(latestNative, false)}
          footer={
            <MetricMetaFooter
              sourceName="Circle contract registry + rwa.xyz"
              sourceUrl="https://developers.circle.com/stablecoins/usdc-contract-addresses"
              sourceTier="TIER_1_OFFICIAL"
              updatedAt={latestDate}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Bridged Supply"
          value={formatMoney(latestBridged, false)}
          footer={
            <MetricMetaFooter
              sourceName="rwa.xyz"
              sourceUrl="https://app.rwa.xyz/stablecoins"
              sourceTier="TIER_2_THIRD_PARTY"
              updatedAt={latestDate}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Native Ratio"
          value={formatPercent(nativeRatioValue)}
          footer={
            <MetricMetaFooter
              sourceName="Derived analytics"
              sourceTier="TIER_3_DERIVED"
              updatedAt={latestDate}
              methodology={getMethodology("native_ratio")}
            />
          }
        />
        <KpiCard
          label="Diversification Index"
          value={formatPercent(diversification)}
          footer={
            <MetricMetaFooter
              sourceName="Derived analytics"
              sourceTier="TIER_3_DERIVED"
              updatedAt={latestDate}
              methodology={getMethodology("network_diversification_index")}
            />
          }
        />
      </KpiStrip>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard
          title="Native vs Bridged Over Time"
          subtitle="Aggregated supply composition"
          sourceName="rwa.xyz + contract registry"
          sourceUrl="https://app.rwa.xyz/stablecoins"
          sourceTier="TIER_2_THIRD_PARTY"
          updatedAt={latestDate}
          methodology={toDrawerProps("native_ratio")}
        >
          <TerminalEChart option={areaOption} hasData={rows.length > 0} height={320} />
        </ChartCard>

        <ChartCard
          title="Circulating Supply by Chain (Treemap)"
          subtitle="Latest snapshot by chain"
          sourceName="rwa.xyz"
          sourceUrl="https://app.rwa.xyz/stablecoins"
          sourceTier="TIER_2_THIRD_PARTY"
          updatedAt={latestDate}
          methodology={toDrawerProps("network_diversification_index")}
        >
          <TerminalEChart option={treemapOption} hasData={latestRows.length > 0} height={320} />
        </ChartCard>
      </div>

      <ChartCard
        title="Chain Share Ranking"
        subtitle="Top chains by latest share"
        sourceName="rwa.xyz"
        sourceUrl="https://app.rwa.xyz/stablecoins"
        sourceTier="TIER_2_THIRD_PARTY"
        updatedAt={latestDate}
        methodology={toDrawerProps("network_diversification_index")}
      >
        <TerminalEChart option={rankingOption} hasData={shareMovers.length > 0} height={320} />
      </ChartCard>

      <DataTable
        rows={shareMovers}
        columns={[
          { key: "chain", header: "Chain" },
          {
            key: "latestShare",
            header: "Chain Share %",
            render: (row) => formatPercent(row.latestShare),
          },
          {
            key: "delta",
            header: "Share Delta",
            render: (row) => formatPercent(row.delta),
          },
          {
            key: "nativeSupply",
            header: "Native Supply",
            render: (row) => formatMoney(row.nativeSupply, false),
          },
          {
            key: "bridgedSupply",
            header: "Bridged Supply",
            render: (row) => formatMoney(row.bridgedSupply, false),
          },
          {
            key: "totalSupply",
            header: "Total Supply",
            render: (row) => formatMoney(row.totalSupply, false),
          },
        ]}
      />
    </div>
  );
}
