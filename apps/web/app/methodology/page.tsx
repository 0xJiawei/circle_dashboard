import { METHODOLOGY_REGISTRY } from "@circle-monitor/db";
import { DataTable } from "@circle-monitor/ui";
import { PageHeader } from "@/components/layout/page-header";

const SOURCE_HIERARCHY = [
  {
    tier: "Tier 1 Official",
    sources: "Circle IR / Pressroom / SEC / Transparency / Developer Contract Addresses",
    usage: "Company financials, reserve disclosures, official supply snapshots, official chain support, and contract addresses",
  },
  {
    tier: "Tier 2 Third-party",
    sources: "rwa.xyz (MVP)",
    usage: "Market cap, network breakdown, transfer volume, and active addresses",
  },
  {
    tier: "Tier 3 Derived",
    sources: "Derived analytics layer",
    usage: "Native ratio, diversification index, supply-to-usage conversion, and score metrics",
  },
];

const REFRESH_RULES = [
  { domain: "Company financials", cadence: "Quarterly" },
  { domain: "Reserve disclosures", cadence: "Weekly / Monthly" },
  { domain: "Current supply snapshot", cadence: "Daily" },
  { domain: "Network activity metrics", cadence: "Daily" },
  { domain: "Derived metrics", cadence: "Daily recompute" },
];

export default function MethodologyPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Methodology"
        description="Defines Circle Monitor metric scopes, formulas, interpretations, caveats, source priority, and refresh cadence. All proxy/model-based metrics are explicitly labeled."
      />

      <section className="space-y-3">
        <h3 className="text-sm font-semibold tracking-wide text-zinc-600">Source hierarchy</h3>
        <DataTable
          rows={SOURCE_HIERARCHY}
          columns={[
            { key: "tier", header: "Tier" },
            { key: "sources", header: "Sources" },
            { key: "usage", header: "Primary Usage" },
          ]}
        />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold tracking-wide text-zinc-600">Refresh cadence</h3>
        <DataTable
          rows={REFRESH_RULES}
          columns={[
            { key: "domain", header: "Domain" },
            { key: "cadence", header: "Cadence" },
          ]}
        />
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold tracking-wide text-zinc-600">Metric definitions</h3>
        <DataTable
          rows={METHODOLOGY_REGISTRY}
          columns={[
            { key: "metricKey", header: "Metric" },
            { key: "metricType", header: "Type" },
            { key: "definition", header: "Definition" },
            { key: "formula", header: "Formula" },
            { key: "interpretation", header: "Interpretation" },
            {
              key: "caveats",
              header: "Caveats",
              render: (row) => row.caveats.join("; "),
            },
            {
              key: "sourcePriority",
              header: "Source Priority",
              render: (row) => row.sourcePriority.join(" > "),
            },
            { key: "refreshCadence", header: "Refresh" },
          ]}
        />
      </section>

      <section className="rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-700 shadow-sm">
        <p className="font-semibold text-zinc-900">Proxy / Model-based disclosure</p>
        <p className="mt-2">
          `coinbase_dependency_score` and `usdc_quality_score` are research proxy metrics, not official accounting line items. Interpret them with their inputs, assumptions, and caveats.
        </p>
      </section>
    </div>
  );
}
