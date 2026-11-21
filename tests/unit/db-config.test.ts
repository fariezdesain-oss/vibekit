import { describe, expect, it } from "vitest";
import { getPoolConfig, withTransaction } from "@/db/client";

describe("Database client configuration", () => {
  it("uses node-postgres pool with max 5 connections and timeouts", () => {
    const config = getPoolConfig("postgres://user:pass@localhost:5432/vibekit");
    expect(config.connectionString).toBe(
      "postgres://user:pass@localhost:5432/vibekit",
    );
    expect(config.max).toBe(5);
    expect(config.connectionTimeoutMillis).toBeGreaterThanOrEqual(15_000);
    expect(config.idleTimeoutMillis).toBeGreaterThan(0);
  });

  it("throws descriptive error when DATABASE_URL is missing", () => {
    expect(() => getPoolConfig("")).toThrow(/DATABASE_URL/i);
  });

  it("exports withTransaction helper", () => {
    expect(typeof withTransaction).toBe("function");
  });
});

