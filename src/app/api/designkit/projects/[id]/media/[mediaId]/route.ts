import { NextResponse } from "next/server";
import { isDesignMediaModelMimeType } from "@/core/design-media";
import { formatContentDisposition } from "@/core/design-references";
import {
  deleteDesignMediaAssetTx,
  getDesignMediaAssetById,
} from "@/db/repositories/design-media-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardUuidMutation } from "@/lib/mutation-guard";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; mediaId: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, mediaId } = await context.params;
  if (!isValidUuid(id) || !isValidUuid(mediaId)) {
    return apiError("VALIDATION_FAILED", "Parameter ID tidak valid.", 400);
  }

  const asset = await getDesignMediaAssetById(session.user.id, id, mediaId);
  if (!asset) {
    return apiError("NOT_FOUND", "Aset media tidak ditemukan.", 404);
  }

  const bodyBuffer = Buffer.from(asset.dataBase64, "base64");
  return new Response(bodyBuffer, {
    status: 200,
    headers: {
      "Content-Type": asset.mimeType,
      "Content-Disposition": formatContentDisposition(
        isDesignMediaModelMimeType(asset.mimeType) ? "attachment" : "inline",
        asset.filename,
      ),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; mediaId: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-media-delete",
    limit: 30,
    prefix: "vibekit:design:media:delete",
    rateLimitMessage:
      "Terlalu banyak penghapusan aset media. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "Parameter ID tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const { mediaId } = await context.params;
  if (!isValidUuid(mediaId)) {
    return apiError("VALIDATION_FAILED", "Parameter ID tidak valid.", 400);
  }

  const deleted = await deleteDesignMediaAssetTx(guard.userId, guard.id, mediaId);
  if (!deleted) {
    return apiError("NOT_FOUND", "Aset media tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deleted: true, id: deleted.id },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
