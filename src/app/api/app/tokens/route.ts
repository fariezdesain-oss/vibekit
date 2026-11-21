import { NextResponse } from "next/server";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import {
  createTokenForUser,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import { createTokenSchema } from "@/lib/schemas/token";

const MAX_ACTIVE_TOKENS_PER_USER = 50;

export async function GET() {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const tokens = await listUserTokens(session.user.id);
  return NextResponse.json({ tokens });
}

export async function POST(request: Request) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Origin permintaan tidak diizinkan.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(`app-tokens-create:${session.user.id}`, {
    limit: 30,
    window: "1 m",
    prefix: "vibekit:tokens:create",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak pembuatan token. Tunggu sebentar lalu coba lagi.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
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

  const existingTokens = await listUserTokens(session.user.id);
  if (existingTokens.length >= MAX_ACTIVE_TOKENS_PER_USER) {
    return apiError(
      "CONFLICT",
      `Batas maksimal ${MAX_ACTIVE_TOKENS_PER_USER} token aktif per akun tercapai. Cabut token lama terlebih dahulu.`,
      409,
    );
  }

  if (parsed.data.projectId) {
    const ownedProject = await getProjectForUser(
      session.user.id,
      parsed.data.projectId,
    );
    if (!ownedProject) {
      return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
    }
  }

  const result = await createTokenForUser(
    session.user.id,
    parsed.data.name,
    parsed.data.projectId,
    parsed.data.scopes,
  );

  return NextResponse.json(result, {
    status: 201,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

