import { NextResponse } from "next/server";
import {
  deleteDesignReferenceTx,
  getDesignReferenceById,
} from "@/db/repositories/design-references-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";

export const runtime = "nodejs";

function formatContentDisposition(
  disposition: "inline" | "attachment",
  filename: string,
): string {
  const asciiFallback = filename.replace(/["\\\r\n]/g, "_");
  const encoded = encodeURIComponent(filename);
  return `${disposition}; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; refId: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, refId } = await context.params;
  if (!isValidUuid(id) || !isValidUuid(refId)) {
    return apiError("VALIDATION_FAILED", "Parameter ID tidak valid.", 400);
  }

  const ref = await getDesignReferenceById(session.user.id, id, refId);
  if (!ref) {
    return apiError("NOT_FOUND", "File referensi tidak ditemukan.", 404);
  }

  const isRasterImage = ref.kind === "image";
  const disposition = isRasterImage ? "inline" : "attachment";
  const bodyBuffer =
    ref.dataBase64 !== null
      ? Buffer.from(ref.dataBase64, "base64")
      : Buffer.from(ref.textContent ?? "", "utf8");

  return new Response(bodyBuffer, {
    status: 200,
    headers: {
      "Content-Type":
        ref.kind === "text" ? `${ref.mimeType}; charset=utf-8` : ref.mimeType,
      "Content-Disposition": formatContentDisposition(disposition, ref.filename),
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": "private, no-store",
    },
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; refId: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError(
      "FORBIDDEN",
      "Permintaan penghapusan dari origin lain ditolak.",
      403,
    );
  }

  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, refId } = await context.params;
  if (!isValidUuid(id) || !isValidUuid(refId)) {
    return apiError("VALIDATION_FAILED", "Parameter ID tidak valid.", 400);
  }

  const deleted = await deleteDesignReferenceTx(session.user.id, id, refId);
  if (!deleted) {
    return apiError("NOT_FOUND", "File referensi tidak ditemukan.", 404);
  }

  return NextResponse.json({ deleted: true, id: deleted.id });
}
