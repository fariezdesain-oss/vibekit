import { NextResponse } from "next/server";
import {
  createTokenForUserTx,
  listUserTokens,
} from "@/db/repositories/tokens-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardSameOriginSession } from "@/lib/mutation-guard";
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
  const guard = await guardSameOriginSession(request, {
    rateLimit: {
      keyPrefix: "app-tokens-create",
      limit: 30,
      prefix: "vibekit:tokens:create",
      rateLimitMessage:
        "Terlalu banyak pembuatan token. Tunggu sebentar lalu coba lagi.",
      failClosedWhenConfigured: true,
    },
  });
  if (!guard.ok) {
    return guard.response;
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
    userId: guard.userId,
    name: parsed.data.name,
    projectId: parsed.data.projectId,
    scopes: parsed.data.scopes,
  });

  if (!result.ok) {
    const status =
      result.code === "CONFLICT"
        ? 409
        : result.code === "VALIDATION_FAILED"
          ? 400
          : 404;
    return apiError(result.code, result.message, status);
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

