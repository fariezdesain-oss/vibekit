import { NextResponse } from "next/server";
import {
  deleteDesignCommentTx,
  resolveOrUpdateDesignCommentTx,
} from "@/db/repositories/design-comments-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { updateDesignCommentSchema } from "@/lib/schemas/design";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; cid: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-comment-update",
    limit: 60,
    prefix: "vibekit:design:comments:update",
    rateLimitMessage:
      "Terlalu banyak pembaruan komentar. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const { cid } = await context.params;
  if (!isValidUuid(cid)) {
    return apiError("VALIDATION_FAILED", "ID tidak valid.", 400);
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) return bodyResult.response;

  const parsed = updateDesignCommentSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Status komentar tidak valid.",
      400,
    );
  }

  const updated = await resolveOrUpdateDesignCommentTx({
    userId: guard.userId,
    projectId: guard.id,
    commentId: cid,
    status: parsed.data.status,
    note: parsed.data.resolution_note,
  });
  if (!updated) return apiError("NOT_FOUND", "Komentar tidak ditemukan.", 404);
  if ("error" in updated) {
    return apiError(
      "CONFLICT",
      updated.message ?? "Konflik status komentar.",
      409,
    );
  }

  return NextResponse.json(updated, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; cid: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-comment-delete",
    limit: 60,
    prefix: "vibekit:design:comments:delete",
    rateLimitMessage:
      "Terlalu banyak penghapusan komentar. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const { cid } = await context.params;
  if (!isValidUuid(cid)) {
    return apiError("VALIDATION_FAILED", "ID tidak valid.", 400);
  }

  const deleted = await deleteDesignCommentTx({
    userId: guard.userId,
    projectId: guard.id,
    commentId: cid,
  });
  if (!deleted) return apiError("NOT_FOUND", "Komentar tidak ditemukan.", 404);
  if ("error" in deleted) {
    return apiError(
      "CONFLICT",
      deleted.message ?? "Komentar revisi tidak dapat dihapus pada status desain saat ini.",
      409,
    );
  }

  return NextResponse.json(deleted, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

