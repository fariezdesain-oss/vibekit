import { NextResponse } from "next/server";
import {
  createTokenForUserTx,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import { createTokenSchema } from "@/lib/schemas/token";

export async function GET() {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const tokens = await listUserTokens(session.user.id);
  return NextResponse.json(
    { tokens },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export async function POST(request: Request) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Origin permintaan tidak diizinkan.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(
    `app-tokens-create:${session.user.id}`,
    {
      limit: 30,
      window: "1 m",
      prefix: "vibekit:tokens:create",
    },
    { failClosedWhenConfigured: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: rate.unavailable
            ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
            : "Terlalu banyak pembuatan token. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: rate.unavailable ? 503 : 429,
        headers: buildRateLimitHeaders(rate.resetAt),
      },
    );
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = createTokenSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data token tidak valid.",
      400,
    );
  }

  const result = await createTokenForUserTx({
    userId: session.user.id,
    name: parsed.data.name,
    projectId: parsed.data.projectId,
    scopes: parsed.data.scopes,
  });

  if (!result.ok) {
    return apiError(
      result.code,
      result.message,
      result.code === "CONFLICT" ? 409 : 404,
    );
  }

  return NextResponse.json(
    { token: result.token, plaintext: result.plaintext },
    {
      status: 201,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

