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
}

export type SameOriginSessionGuardResult =
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse };

export type UuidMutationGuardResult =
  | { ok: true; userId: string; id: string }
  | { ok: false; response: NextResponse };

/**
 * Enforces same-origin CSRF and fresh session auth (`disableCookieCache: true`)
 * for cookie-authenticated mutation routes.
 */
export async function guardSameOriginSession(
  request: Request,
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
  const sessionGuard = await guardSameOriginSession(request);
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
  );
  if (!rate.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "RATE_LIMITED",
            message: options.rateLimitMessage,
          },
        },
        { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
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

