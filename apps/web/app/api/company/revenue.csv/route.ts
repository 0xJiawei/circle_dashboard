import { getCompanyPageData } from "@/lib/data";

const escapeCsv = (value: string) => {
  if (value.includes(",") || value.includes("\"") || value.includes("\n")) {
    return `"${value.replace(/\"/g, '""')}"`;
  }
  return value;
};

export async function GET() {
  const rows = await getCompanyPageData("ALL");

  const headers = [
    "period",
    "reported_at",
    "reserve_income",
    "other_revenue",
    "total_revenue",
    "distribution_costs",
    "operating_expenses",
    "adjusted_operating_expenses",
    "net_income",
    "avg_usdc_circulation",
    "reserve_efficiency",
  ];

  const lines = [headers.join(",")];

  for (const row of rows) {
    const values = [
      row.period,
      row.reportedAt ?? "",
      row.reserveIncome?.toString() ?? "",
      row.otherRevenue?.toString() ?? "",
      row.totalRevenue?.toString() ?? "",
      row.distributionCosts?.toString() ?? "",
      row.operatingExpenses?.toString() ?? "",
      row.adjustedOperatingExpenses?.toString() ?? "",
      row.netIncome?.toString() ?? "",
      row.avgUsdcCirculation?.toString() ?? "",
      row.reserveEfficiency?.toString() ?? "",
    ];

    lines.push(values.map(escapeCsv).join(","));
  }

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=company_revenue.csv",
    },
  });
}
