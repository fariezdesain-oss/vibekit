import type { Duration, Ratelimit } from "@upstash/ratelimit";

export interface RateLimitResult {
  allowed: boolean;
  resetAt?: number;
  unavailable?: boolean;
}

export interface RateLimitOptions {
  url?: string;
  token?: string;
  failClosed?: boolean;
  failClosedWhenConfigured?: boolean;
  fallbackInMemory?: boolean;
  limiterOverride?: (
    key: string,
  ) => Promise<{ success: boolean; reset?: number }>;
}

export interface RateLimitPolicy {
  limit: number;
  window: Duration;
  prefix: string;
}

const MCP_POLICY: RateLimitPolicy = {
  limit: 60,
  window: "1 m",
  prefix: "vibekit:mcp",
};

const cachedLimiters = new Map<string, Ratelimit>();
const MAX_MEMORY_RATE_LIMIT_KEYS = 2_000;
const memoryRateLimitBuckets = new Map<string, number[]>();

function parseWindowDurationMs(window: Duration): number {
  const match = /^(\d+)\s*(ms|s|m|h|d)$/i.exec(String(window).trim());
  if (!match) return 60_000;
  const value = Number(match[1]);
  const unit = match[2]!.toLowerCase();
  const factor =
    unit === "ms"
      ? 1
      : unit === "s"
        ? 1_000
        : unit === "m"
          ? 60_000
          : unit === "h"
            ? 3_600_000
            : 86_400_000;
  return Math.max(1_000, value * factor);
}

function checkInMemoryRateLimit(
  bucketKey: string,
  policy: RateLimitPolicy,
): RateLimitResult {
  const now = Date.now();
  const windowMs = parseWindowDurationMs(policy.window);
  const cutoff = now - windowMs;

  if (
    !memoryRateLimitBuckets.has(bucketKey) &&
    memoryRateLimitBuckets.size >= MAX_MEMORY_RATE_LIMIT_KEYS
  ) {
    for (const [k, timestamps] of memoryRateLimitBuckets.entries()) {
      if (timestamps.length === 0 || timestamps[timestamps.length - 1]! <= cutoff) {
        memoryRateLimitBuckets.delete(k);
      }
    }
    if (memoryRateLimitBuckets.size >= MAX_MEMORY_RATE_LIMIT_KEYS) {
      const oldestKey = memoryRateLimitBuckets.keys().next().value;
      if (oldestKey !== undefined) {
        memoryRateLimitBuckets.delete(oldestKey);
      }
    }
  }

  const existing = memoryRateLimitBuckets.get(bucketKey) ?? [];
  const active = existing.filter((ts) => ts > cutoff);
  if (active.length >= policy.limit) {
    memoryRateLimitBuckets.set(bucketKey, active);
    return {
      allowed: false,
      resetAt: active[0]! + windowMs,
    };
  }
  active.push(now);
  memoryRateLimitBuckets.set(bucketKey, active);
  return { allowed: true };
}

async function getUpstashLimiter(
  url: string,
  token: string,
  policy: RateLimitPolicy,
): Promise<Ratelimit> {
  const cacheKey = `${url}:${token}:${policy.prefix}:${policy.limit}:${policy.window}`;
  let limiter = cachedLimiters.get(cacheKey);
  if (!limiter) {
    const [{ Ratelimit }, { Redis }] = await Promise.all([
      import("@upstash/ratelimit"),
      import("@upstash/redis"),
    ]);
    const redis = new Redis({ url, token });
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(policy.limit, policy.window),
      prefix: policy.prefix,
    });
    cachedLimiters.set(cacheKey, limiter);
  }
  return limiter;
}

/**
 * Extracts client IP from trusted proxy headers (never blindly trusting
 * spoofable CDN headers like CF-Connecting-IP unless explicitly configured).
 */
export function extractClientIp(requestOrHeaders: Request | Headers): string {
  const hdrs =
    requestOrHeaders instanceof Headers
      ? requestOrHeaders
      : requestOrHeaders.headers;

  const configuredHeader = (process.env.TRUSTED_PROXY_HEADER ?? "")
    .trim()
    .toLowerCase();
  if (configuredHeader) {
    const explicit = hdrs
      .get(configuredHeader)
      ?.split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .at(-1);
    return explicit || "unknown";
  }

  const directIp =
    process.env.VERCEL === "1"
      ? hdrs
          .get("x-vercel-forwarded-for")
          ?.split(",")
          .map((part) => part.trim())
          .filter(Boolean)
          .at(-1)
      : undefined;

  if (directIp) {
    return directIp;
  }

  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) {
    const rightmost = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .at(-1);
    if (rightmost) {
      return rightmost;
    }
  }

  return "unknown";
}

export function buildRateLimitHeaders(
  resetAt?: number,
): Record<string, string> {
  if (typeof resetAt !== "number" || !Number.isFinite(resetAt)) {
    return {};
  }
  const diffMs = resetAt - Date.now();
  if (diffMs <= 0) {
    return {};
  }
  return {
    "Retry-After": String(Math.max(1, Math.ceil(diffMs / 1000))),
  };
}

export async function checkRateLimit(
  key: string,
  policy: RateLimitPolicy,
  options?: RateLimitOptions,
): Promise<RateLimitResult> {
  if (options?.limiterOverride) {
    try {
      const res = await options.limiterOverride(key);
      return { allowed: res.success, resetAt: res.reset };
    } catch (err) {
      console.error(`[ratelimit] Limiter override error (${policy.prefix}):`, err);
      return options.failClosed || options.failClosedWhenConfigured
        ? { allowed: false, unavailable: true }
        : { allowed: true };
    }
  }

  const url = (options?.url ?? process.env.UPSTASH_REDIS_REST_URL ?? "").trim();
  const token = (
    options?.token ??
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    ""
  ).trim();

  if (!url || !token) {
    if (options?.fallbackInMemory) {
      return checkInMemoryRateLimit(`${policy.prefix}:${key}`, policy);
    }
    if (options?.failClosed && process.env.NODE_ENV === "production") {
      return { allowed: false, unavailable: true };
    }
    return { allowed: true };
  }

  try {
    const limiter = await getUpstashLimiter(url, token, policy);
    const res = await limiter.limit(key);
    return { allowed: res.success, resetAt: res.reset };
  } catch (err) {
    console.error(`[ratelimit] Upstash Redis error (${policy.prefix}):`, err);
    return options?.failClosed || options?.failClosedWhenConfigured
      ? { allowed: false, unavailable: true }
      : { allowed: true };
  }
}

export async function checkMcpRateLimit(
  key: string,
  options?: RateLimitOptions,
): Promise<RateLimitResult> {
  return checkRateLimit(key, MCP_POLICY, options);
}

