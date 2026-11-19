import { NextResponse } from "next/server";
import { z } from "zod";
import {
  revokeUserToken,
  updateTokenScopesForUser,
} from "@/db/repositories/tokens-repo";
import { apiError, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { updateTokenScopesSchema } from "@/lib/schemas/token";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("VALIDATION_FAILED", "ID token tidak valid.", 400);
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
    session.user.id,
    id,
    parsed.data.scopes,
  );
  if (!token) {
    return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
  }

  return NextResponse.json({ token });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id } = await context.params;
  if (!z.string().uuid().safeParse(id).success) {
    return apiError("VALIDATION_FAILED", "ID token tidak valid.", 400);
  }

  const revoked = await revokeUserToken(session.user.id, id);
  if (!revoked) {
    return apiError("NOT_FOUND", "Token tidak ditemukan.", 404);
  }

  return NextResponse.json({ revoked });
}

