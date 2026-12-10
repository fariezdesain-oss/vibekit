import { describe, expect, it } from "vitest";
import { getPoolConfig, withTransaction } from "@/db/client";

describe("Database client configuration", () => {
  it("uses node-postgres pool with PgBouncer-safe config and env-configurable max", () => {
    const config = getPoolConfig("postgres://user:pass@localhost:5432/vibekit");
    expect(config.connectionString).toBe(
      "postgres://user:pass@localhost:5432/vibekit",
    );
    expect(config.max).toBe(5);
    expect(config.connectionTimeoutMillis).toBeGreaterThanOrEqual(15_000);
    expect(config.idleTimeoutMillis).toBeGreaterThan(0);
    expect(config.query_timeout).toBe(30_000);
    expect(config.statement_timeout).toBeUndefined();
    expect(config.lock_timeout).toBeUndefined();

    const prev = process.env.DB_POOL_MAX;
    try {
      process.env.DB_POOL_MAX = "12";
      expect(getPoolConfig("postgres://user:pass@localhost:5432/vibekit").max).toBe(12);
      process.env.DB_POOL_MAX = "999";
      expect(getPoolConfig("postgres://user:pass@localhost:5432/vibekit").max).toBe(20);
      process.env.DB_POOL_MAX = "invalid";
      expect(getPoolConfig("postgres://user:pass@localhost:5432/vibekit").max).toBe(5);
    } finally {
      if (prev === undefined) delete process.env.DB_POOL_MAX;
      else process.env.DB_POOL_MAX = prev;
    }
  });

  it("throws descriptive error when DATABASE_URL is missing", () => {
    expect(() => getPoolConfig("")).toThrow(/DATABASE_URL/i);
  });

  it("exports withTransaction helper", () => {
    expect(typeof withTransaction).toBe("function");
  });
});

