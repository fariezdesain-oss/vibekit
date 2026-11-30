import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

const POOL_MAX_CONNECTIONS = 5;
const POOL_CONNECTION_TIMEOUT_MS = 15_000;
const POOL_IDLE_TIMEOUT_MS = 30_000;
const POOL_STATEMENT_TIMEOUT_MS = 30_000;
const POOL_LOCK_TIMEOUT_MS = 10_000;

export function getPoolConfig(databaseUrl?: string): PoolConfig {
  const connectionString = (databaseUrl ?? process.env.DATABASE_URL ?? "").trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL wajib diisi di environment sebelum mengakses database.",
    );
  }
  return {
    connectionString,
    max: POOL_MAX_CONNECTIONS,
    connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
    statement_timeout: POOL_STATEMENT_TIMEOUT_MS,
    lock_timeout: POOL_LOCK_TIMEOUT_MS,
  };
}

const globalForDb = globalThis as unknown as {
  __vibekitPool?: Pool;
  __vibekitDb?: AppDatabase;
};

export function getPool(): Pool {
  if (!globalForDb.__vibekitPool) {
    const pool = new Pool(getPoolConfig());
    pool.on("error", (err) => {
      console.error("[db] Unexpected idle PostgreSQL pool error:", err);
    });
    globalForDb.__vibekitPool = pool;
  }
  return globalForDb.__vibekitPool;
}

export function getDb(): AppDatabase {
  if (!globalForDb.__vibekitDb) {
    globalForDb.__vibekitDb = drizzle(getPool(), { schema });
  }
  return globalForDb.__vibekitDb;
}

export async function withTransaction<T>(
  fn: (tx: DbTransaction) => Promise<T>,
): Promise<T> {
  return getDb().transaction(fn);
}

