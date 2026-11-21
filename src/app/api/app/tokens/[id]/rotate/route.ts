import { NextResponse } from "next/server";
import { z } from "zod";
import { rotateUserToken } from "@/db/repositories/tokens-repo";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Origin permintaan tidak diizinkan.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(`app-tokens-rotate:${session.user.id}`, {
    limit: 30,
    window: "1 m",
    prefix: "vibekit:tokens:rotate",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak rotasi token. Tunggu sebentar lalu coba lagi.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
    );
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("VALIDATION_FAILED", "ID token tidak valid.", 400);
  }

  const rotated = await rotateUserToken(session.user.id, id);
  if (!rotated) {
    return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
  }

  return NextResponse.json(rotated, {
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
