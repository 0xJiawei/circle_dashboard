import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

let database: PostgresJsDatabase<typeof schema> | null = null;

export const getDatabase = (): PostgresJsDatabase<typeof schema> | null => {
  if (database) return database;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  const rawMaxConnections = Number(process.env.POSTGRES_MAX_CONNECTIONS ?? (process.env.VERCEL ? 5 : 1));
  const maxConnections = Number.isFinite(rawMaxConnections) && rawMaxConnections > 0 ? rawMaxConnections : 1;
  const requiresSsl = (process.env.DATABASE_SSL ?? "").toLowerCase() === "require";

  const client = postgres(connectionString, {
    max: maxConnections,
    idle_timeout: 20,
    connect_timeout: 8,
    // Better compatibility with pooled/serverless PostgreSQL providers.
    prepare: false,
    ...(requiresSsl ? { ssl: "require" as const } : {}),
  });

  database = drizzle(client, { schema });
  return database;
};
