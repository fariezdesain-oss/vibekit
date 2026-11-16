import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool, type PoolConfig } from "pg";
import * as schema from "./schema";

export type AppDatabase = NodePgDatabase<typeof schema>;
export type DbTransaction = Parameters<Parameters<AppDatabase["transaction"]>[0]>[0];

const POOL_MAX_CONNECTIONS = 5;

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
  };
}

const globalForDb = globalThis as unknown as {
  __vibekitPool?: Pool;
  __vibekitDb?: AppDatabase;
};

export function getPool(): Pool {
  if (!globalForDb.__vibekitPool) {
    globalForDb.__vibekitPool = new Pool(getPoolConfig());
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

