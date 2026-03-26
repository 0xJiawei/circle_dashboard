import { contractRegistrySync } from "./jobs/contract-registry-sync";
import { dailyChainMetricsSync } from "./jobs/daily-chain-metrics-sync";
import { dailyDerivedMetricsCompute } from "./jobs/daily-derived-metrics-compute";
import { dailySupplySync } from "./jobs/daily-supply-sync";
import { eventsTimelineSync } from "./jobs/events-timeline-sync";
import { quarterlyCompanySync } from "./jobs/quarterly-company-sync";

const jobs = {
  quarterly_company_sync: quarterlyCompanySync,
  contract_registry_sync: contractRegistrySync,
  daily_supply_sync: dailySupplySync,
  daily_chain_metrics_sync: dailyChainMetricsSync,
  daily_derived_metrics_compute: dailyDerivedMetricsCompute,
  events_timeline_sync: eventsTimelineSync,
} as const;

type JobName = keyof typeof jobs;

const run = async () => {
  const args = process.argv.slice(2);
  const jobFlag = args.find((arg) => arg.startsWith("--job="));
  const requestedJob = jobFlag?.replace("--job=", "") as JobName | undefined;

  if (requestedJob) {
    if (!jobs[requestedJob]) {
      throw new Error(`Unknown job: ${requestedJob}`);
    }
    const result = await jobs[requestedJob]();
    console.info(`[worker] ${requestedJob} completed`, result);
    return;
  }

  for (const [name, job] of Object.entries(jobs) as Array<[JobName, () => Promise<unknown>]>) {
    try {
      const result = await job();
      console.info(`[worker] ${name} completed`, result);
    } catch (error) {
      console.error(`[worker] ${name} failed`, error);
    }
  }
};

run().catch((error) => {
  console.error("[worker] fatal", error);
  process.exit(1);
});
