import { NextResponse } from "next/server";
import { formatAttachmentContentDisposition } from "@/core/project-attachments";
import {
  deleteProjectAttachmentTx,
  getProjectAttachmentForUser,
} from "@/db/repositories/project-attachments-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardUuidMutation } from "@/lib/mutation-guard";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; attachmentId: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, attachmentId } = await context.params;
  if (!isValidUuid(id) || !isValidUuid(attachmentId)) {
    return apiError("VALIDATION_FAILED", "Parameter ID tidak valid.", 400);
  }

  const att = await getProjectAttachmentForUser(
    session.user.id,
    id,
    attachmentId,
  );
  if (!att) {
    return apiError("NOT_FOUND", "Lampiran project tidak ditemukan.", 404);
  }

  if (att.kind !== "image" || !att.dataBase64) {
    return apiError(
      "VALIDATION_FAILED",
      "Pratinjau biner hanya tersedia untuk lampiran gambar (PNG/JPEG/WebP).",
      400,
    );
  }

  const bodyBuffer = Buffer.from(att.dataBase64, "base64");
  return new Response(bodyBuffer, {
    status: 200,
    headers: {
      "Content-Type": att.mimeType,
      "Content-Disposition": formatAttachmentContentDisposition(
        "inline",
        att.filename,
      ),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; attachmentId: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "project-attachment-delete",
    limit: 30,
    prefix: "vibekit:project:attachments:delete",
    rateLimitMessage:
      "Terlalu banyak permintaan penghapusan lampiran. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "Parameter ID tidak valid.",
  });
  if (!guard.ok) {
    return guard.response;
  }

  const { attachmentId } = await context.params;
  if (!isValidUuid(attachmentId)) {
    return apiError("VALIDATION_FAILED", "Parameter ID tidak valid.", 400);
  }

  const deleted = await deleteProjectAttachmentTx(
    guard.userId,
    guard.id,
    attachmentId,
  );
  if (!deleted) {
    return apiError("NOT_FOUND", "Lampiran project tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deleted: true, id: deleted.id },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
