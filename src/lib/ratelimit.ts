import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export interface RateLimitResult {
  allowed: boolean;
  resetAt?: number;
}

export interface RateLimitOptions {
  url?: string;
  token?: string;
  limiterOverride?: (
    key: string,
  ) => Promise<{ success: boolean; reset?: number }>;
}

let cachedLimiter: Ratelimit | null = null;
let cachedEnvKey = "";

function getUpstashLimiter(url: string, token: string): Ratelimit {
  const key = `${url}:${token}`;
  if (!cachedLimiter || cachedEnvKey !== key) {
    const redis = new Redis({ url, token });
    cachedLimiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(60, "1 m"),
      prefix: "vibekit:mcp",
    });
    cachedEnvKey = key;
  }
  return cachedLimiter;
}

export async function checkMcpRateLimit(
  tokenId: string,
  options?: RateLimitOptions,
): Promise<RateLimitResult> {
  if (options?.limiterOverride) {
    const res = await options.limiterOverride(tokenId);
    return { allowed: res.success, resetAt: res.reset };
  }

  const url = (options?.url ?? process.env.UPSTASH_REDIS_REST_URL ?? "").trim();
  const token = (
    options?.token ??
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    ""
  ).trim();

  if (!url || !token) {
    return { allowed: true };
  }

  const limiter = getUpstashLimiter(url, token);
  const res = await limiter.limit(tokenId);
  return { allowed: res.success, resetAt: res.reset };
}

