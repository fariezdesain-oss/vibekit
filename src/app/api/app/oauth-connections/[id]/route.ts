import { NextResponse } from "next/server";
import { revokeUserOAuthConnection } from "@/db/repositories/oauth-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID koneksi OAuth tidak valid.", 400);
  }

  const revoked = await revokeUserOAuthConnection(session.user.id, id);
  if (!revoked) {
    return apiError("NOT_FOUND", "Koneksi OAuth tidak ditemukan.", 404);
  }

  return NextResponse.json({ revoked: true, id: revoked.id });
}
