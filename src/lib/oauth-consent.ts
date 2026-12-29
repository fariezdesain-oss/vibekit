import { Redis } from "@upstash/redis";
import { getDb } from "@/db/client";
import { oauthConsentJtis } from "@/db/schema";

const CONSUMED_TTL_CAP_SECONDS = 15 * 60;

const globalConsentStore = globalThis as unknown as {
  __vibekitConsentRedis?: Redis | null;
  __vibekitConsumedJtis?: Map<string, number>;
};

function getConsentRedisClient(): Redis | null {
  if (globalConsentStore.__vibekitConsentRedis !== undefined) {
    return globalConsentStore.__vibekitConsentRedis;
  }
  const hasUrl = Boolean(process.env.UPSTASH_REDIS_REST_URL?.trim());
  const hasToken = Boolean(process.env.UPSTASH_REDIS_REST_TOKEN?.trim());
  if (!hasUrl || !hasToken) {
    globalConsentStore.__vibekitConsentRedis = null;
    return null;
  }
  globalConsentStore.__vibekitConsentRedis = Redis.fromEnv();
  return globalConsentStore.__vibekitConsentRedis;
}

/**
 * Atomically consumes an OAuth consent token `jti` once within its remaining TTL
 * so a consent decision cannot be replayed across approve/deny calls.
 */
export async function consumeOAuthConsentJti(
  jti: string,
  ttlSeconds = 600,
): Promise<boolean> {
  const safeTtl = Math.max(
    60,
    Math.min(CONSUMED_TTL_CAP_SECONDS, Math.ceil(ttlSeconds)),
  );
  const redis = getConsentRedisClient();
  if (redis) {
    try {
      const result = await redis.set(`vibekit:oauth:consent:jti:${jti}`, "1", {
        nx: true,
        ex: safeTtl,
      });
      return result === "OK";
    } catch (error) {
      if (process.env.NODE_ENV === "production") {
        throw error;
      }
    }
  }

  if (process.env.DATABASE_URL?.trim()) {
    const expiresAt = new Date(Date.now() + safeTtl * 1000);
    const inserted = await getDb()
      .insert(oauthConsentJtis)
      .values({ jti, expiresAt })
      .onConflictDoNothing({ target: oauthConsentJtis.jti })
      .returning({ jti: oauthConsentJtis.jti });
    return inserted.length > 0;
  }

  const now = Date.now();
  const map = (globalConsentStore.__vibekitConsumedJtis ??= new Map());
  if (map.size > 5000) {
    for (const [key, exp] of map.entries()) {
      if (exp <= now) {
        map.delete(key);
      }
    }
  }
  const existingExp = map.get(jti);
  if (existingExp !== undefined && existingExp > now) {
    return false;
  }
  map.set(jti, now + safeTtl * 1000);
  return true;
}
