import { NextResponse } from "next/server";
import { deleteDesignTemplatePackForUser } from "@/db/repositories/design-template-packs-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { guardSameOriginSession } from "@/lib/mutation-guard";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ packId: string }> },
) {
  const guard = await guardSameOriginSession(request, {
    rateLimit: {
      keyPrefix: "designkit-tpl-pack-delete",
      limit: 30,
      prefix: "vibekit:design:tplpack:delete",
      rateLimitMessage:
        "Terlalu banyak permintaan penghapusan Template Pack. Tunggu sebentar lalu coba lagi.",
    },
  });
  if (!guard.ok) return guard.response;

  const { packId } = await context.params;
  if (!isValidUuid(packId)) {
    return apiError("VALIDATION_FAILED", "ID Template Pack tidak valid.", 400);
  }

  const deleted = await deleteDesignTemplatePackForUser(
    guard.userId,
    packId,
  );
  if (!deleted) {
    return apiError("NOT_FOUND", "Template Pack tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deleted: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
