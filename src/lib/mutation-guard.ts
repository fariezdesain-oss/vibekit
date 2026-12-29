import type { Duration } from "@upstash/ratelimit";
import { NextResponse } from "next/server";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export interface UuidMutationGuardOptions {
  keyPrefix: string;
  prefix: string;
  rateLimitMessage: string;
  invalidIdMessage: string;
  limit?: number;
  window?: Duration;
  failClosedWhenConfigured?: boolean;
}

export type SameOriginSessionGuardResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

export type UuidMutationGuardResult =
  | { ok: true; userId: string; id: string }
  | { ok: false; response: NextResponse };

export interface SameOriginSessionRateLimitOptions {
  keyPrefix?: string;
  prefix?: string;
  limit?: number;
  window?: Duration;
  rateLimitMessage?: string;
  failClosedWhenConfigured?: boolean;
}

/**
 * Enforces same-origin CSRF, fresh session auth (`disableCookieCache: true`),
 * and optional per-user rate limiting (enabled by default) for cookie-authenticated mutation routes.
 */
export async function guardSameOriginSession(
  request: Request,
  options?: { rateLimit?: false | SameOriginSessionRateLimitOptions },
): Promise<SameOriginSessionGuardResult> {
  if (!verifySameOriginMutation(request.headers, request)) {
    return {
      ok: false,
      response: apiError("FORBIDDEN", "Origin permintaan tidak diizinkan.", 403),
    };
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return {
      ok: false,
      response: apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401),
    };
  }

  if (options?.rateLimit !== false) {
    const rl = options?.rateLimit;
    const rate = await checkRateLimit(
      `${rl?.keyPrefix ?? "app-mutation"}:${session.user.id}`,
      {
        limit: rl?.limit ?? 60,
        window: rl?.window ?? "1 m",
        prefix: rl?.prefix ?? "vibekit:app:mutation",
      },
      rl?.failClosedWhenConfigured
        ? { failClosedWhenConfigured: true, fallbackInMemory: true }
        : { fallbackInMemory: true },
    );
    if (!rate.allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: {
              code: rate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
              message: rate.unavailable
                ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
                : rl?.rateLimitMessage ??
                  "Terlalu banyak permintaan. Coba lagi dalam beberapa saat.",
            },
          },
          {
            status: rate.unavailable ? 503 : 429,
            headers: {
              "Cache-Control": "private, no-store",
              ...buildRateLimitHeaders(rate.resetAt),
            },
          },
        ),
      };
    }
  }

  return { ok: true, userId: session.user.id };
}

/**
 * Enforces same-origin CSRF, fresh session auth, per-user rate limiting,
 * and UUID path validation for cookie-authenticated `[id]` mutation routes.
 */
export async function guardUuidMutation(
  request: Request,
  context: { params: Promise<{ id: string }> },
  options: UuidMutationGuardOptions,
): Promise<UuidMutationGuardResult> {
  const sessionGuard = await guardSameOriginSession(request, {
    rateLimit: false,
  });
  if (!sessionGuard.ok) {
    return sessionGuard;
  }

  const rate = await checkRateLimit(
    `${options.keyPrefix}:${sessionGuard.userId}`,
    {
      limit: options.limit ?? 30,
      window: options.window ?? "1 m",
      prefix: options.prefix,
    },
    options.failClosedWhenConfigured
      ? { failClosedWhenConfigured: true, fallbackInMemory: true }
      : { fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: rate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
            message: rate.unavailable
              ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
              : options.rateLimitMessage,
          },
        },
        {
          status: rate.unavailable ? 503 : 429,
          headers: {
            "Cache-Control": "private, no-store",
            ...buildRateLimitHeaders(rate.resetAt),
          },
        },
      ),
    };
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return {
      ok: false,
      response: apiError("VALIDATION_FAILED", options.invalidIdMessage, 400),
    };
  }

  return { ok: true, userId: sessionGuard.userId, id };
}

