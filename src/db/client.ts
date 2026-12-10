import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

const DEFAULT_POOL_MAX_CONNECTIONS = 5;
const MIN_POOL_MAX_CONNECTIONS = 1;
const MAX_POOL_MAX_CONNECTIONS = 20;
const POOL_CONNECTION_TIMEOUT_MS = 15_000;
const POOL_IDLE_TIMEOUT_MS = 30_000;
const POOL_STATEMENT_TIMEOUT_MS = 30_000;
const POOL_LOCK_TIMEOUT_MS = 10_000;

function resolvePoolMaxConnections(): number {
  const raw = (process.env.DB_POOL_MAX ?? "").trim();
  if (!raw) return DEFAULT_POOL_MAX_CONNECTIONS;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return DEFAULT_POOL_MAX_CONNECTIONS;
  return Math.min(
    MAX_POOL_MAX_CONNECTIONS,
    Math.max(MIN_POOL_MAX_CONNECTIONS, parsed),
  );
}

export function getPoolConfig(databaseUrl?: string): PoolConfig {
  const connectionString = (databaseUrl ?? process.env.DATABASE_URL ?? "").trim();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL wajib diisi di environment sebelum mengakses database.",
    );
  }
  return {
    connectionString,
    max: resolvePoolMaxConnections(),
    connectionTimeoutMillis: POOL_CONNECTION_TIMEOUT_MS,
    idleTimeoutMillis: POOL_IDLE_TIMEOUT_MS,
    query_timeout: POOL_STATEMENT_TIMEOUT_MS,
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
  return getDb().transaction(async (tx) => {
    if (typeof tx.execute === "function") {
      await tx.execute(
        sql.raw(
          `SET LOCAL statement_timeout = '${POOL_STATEMENT_TIMEOUT_MS}'; SET LOCAL lock_timeout = '${POOL_LOCK_TIMEOUT_MS}'`,
        ),
      );
    }
    return fn(tx);
  });
}

