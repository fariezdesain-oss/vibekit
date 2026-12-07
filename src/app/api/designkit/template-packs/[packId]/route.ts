import { NextResponse } from "next/server";
import { deleteDesignTemplatePackForUser } from "@/db/repositories/design-template-packs-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ packId: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { packId } = await context.params;
  if (!isValidUuid(packId)) {
    return apiError("VALIDATION_FAILED", "ID Template Pack tidak valid.", 400);
  }

  const deleted = await deleteDesignTemplatePackForUser(
    session.user.id,
    packId,
  );
  if (!deleted) {
    return apiError("NOT_FOUND", "Template Pack tidak ditemukan.", 404);
  }

  return NextResponse.json({ deleted: true });
}
