import { NextResponse } from "next/server";
import {
  revokeUserToken,
  updateTokenScopesForUser,
} from "@/db/repositories/tokens-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { updateTokenScopesSchema } from "@/lib/schemas/token";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "app-tokens-update",
    prefix: "vibekit:tokens:update",
    rateLimitMessage:
      "Terlalu banyak pembaruan scope token. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID token tidak valid.",
  });
  if (!guard.ok) {
    return guard.response;
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = updateTokenScopesSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Scope token tidak valid.",
      400,
    );
  }

  const token = await updateTokenScopesForUser(
    guard.userId,
    guard.id,
    parsed.data.scopes,
  );
  if (!token) {
    return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { token },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "app-tokens-revoke",
    prefix: "vibekit:tokens:revoke",
    rateLimitMessage:
      "Terlalu banyak pencabutan token. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID token tidak valid.",
  });
  if (!guard.ok) {
    return guard.response;
  }

  const revoked = await revokeUserToken(guard.userId, guard.id);
  if (!revoked) {
    return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { revoked },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}

