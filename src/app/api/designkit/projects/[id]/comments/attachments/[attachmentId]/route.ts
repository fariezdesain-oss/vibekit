import { formatContentDisposition } from "@/core/design-references";
import { getDesignCommentAttachmentById } from "@/db/repositories/design-comments-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { createChunkedByteStream } from "@/lib/stream-response";

export const runtime = "nodejs";
export const maxDuration = 60;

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

  const att = await getDesignCommentAttachmentById({
    userId: session.user.id,
    projectId: id,
    attachmentId,
  });
  if (!att) {
    return apiError("NOT_FOUND", "Lampiran komentar tidak ditemukan.", 404);
  }

  if (att.kind !== "text" && att.dataBase64 === null) {
    return apiError(
      "NOT_FOUND",
      "Lampiran biner sudah dibersihkan oleh kebijakan retensi (> 30 hari setelah komentar selesai).",
      410,
    );
  }

  const isRasterImage = att.kind === "image" && Boolean(att.dataBase64);
  const disposition = isRasterImage ? "inline" : "attachment";
  const bodyBuffer =
    att.dataBase64 !== null
      ? Buffer.from(att.dataBase64, "base64")
      : Buffer.from(att.textContent ?? "", "utf8");

  return new Response(createChunkedByteStream(bodyBuffer), {
    status: 200,
    headers: {
      "Content-Type":
        att.kind === "text" && att.dataBase64 === null
          ? `${att.mimeType}; charset=utf-8`
          : att.mimeType,
      "Content-Disposition": formatContentDisposition(disposition, att.filename),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}
