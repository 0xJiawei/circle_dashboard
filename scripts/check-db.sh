#!/usr/bin/env bash
set -euo pipefail

echo "[db:check] DATABASE_URL=${DATABASE_URL:-<missing>}"

pnpm --filter @circle-monitor/db exec node --input-type=module -e '
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("[db:check] DATABASE_URL is missing.");
  process.exit(1);
}

const sql = postgres(url, {
  max: 1,
  connect_timeout: 8,
  prepare: false,
  ...(String(process.env.DATABASE_SSL ?? "").toLowerCase() === "require" ? { ssl: "require" } : {}),
});

try {
  const result = await sql.unsafe("select now() as now");
  console.log("[db:check] ok", result[0]?.now ?? "");
} catch (error) {
  console.error("[db:check] failed", error);
  process.exit(1);
} finally {
  await sql.end({ timeout: 5 });
}
'
