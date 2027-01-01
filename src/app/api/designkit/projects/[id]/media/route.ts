import { NextResponse } from "next/server";
import {
  MAX_DESIGN_MEDIA_GLB_BYTES,
  validateAndExtractDesignMediaAsset,
} from "@/core/design-media";
import {
  addDesignMediaAssetTx,
  listDesignMediaAssetMetaForProject,
} from "@/db/repositories/design-media-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { readFormDataWithLimit } from "@/lib/multipart-limit";
import { guardUuidMutation } from "@/lib/mutation-guard";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const project = await getProjectForUser(session.user.id, id);
  if (!project) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const assets = await listDesignMediaAssetMetaForProject(session.user.id, id);
  return NextResponse.json(
    { assets },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "design-media",
    limit: 30,
    prefix: "vibekit:design:media",
    failClosedWhenConfigured: true,
    rateLimitMessage:
      "Terlalu banyak unggahan aset media. Coba lagi sebentar.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;
  const { userId, id } = guard;

  const maxBodyBytes = MAX_DESIGN_MEDIA_GLB_BYTES + 256 * 1024;
  const contentLengthRaw = request.headers.get("content-length");
  if (contentLengthRaw) {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
      return apiError(
        "PAYLOAD_TOO_LARGE",
        "Ukuran file melebihi batas maksimal (1 MB gambar / 2 MB model 3D GLB).",
        413,
      );
    }
  }

  const project = await getProjectForUser(userId, id);
  if (!project) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const formResult = await readFormDataWithLimit(request, maxBodyBytes);
  if (!formResult.ok) {
    if (formResult.reason === "too_large") {
      return apiError(
        "PAYLOAD_TOO_LARGE",
        "Ukuran file melebihi batas maksimal (1 MB gambar / 2 MB model 3D GLB).",
        413,
      );
    }
    return apiError(
      "VALIDATION_FAILED",
      "Body unggahan harus berupa multipart/form-data.",
      400,
    );
  }
  const formData = formResult.formData;

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return apiError(
      "VALIDATION_FAILED",
      "Pilih satu file media (PNG, JPEG, WebP, atau model 3D GLB).",
      400,
    );
  }

  if (file.size > MAX_DESIGN_MEDIA_GLB_BYTES) {
    return apiError(
      "VALIDATION_FAILED",
      `File "${file.name}" melebihi batas maksimal 2 MB.`,
      400,
    );
  }

  const slugInput = formData.get("slug");
  const altInput = formData.get("altText");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const parsed = validateAndExtractDesignMediaAsset({
    filename: file.name || "media.png",
    mimeType: file.type,
    bytes,
    slug: typeof slugInput === "string" ? slugInput : undefined,
    altText: typeof altInput === "string" ? altInput : undefined,
  });

  if (!parsed.ok) {
    return apiError("VALIDATION_FAILED", parsed.message, 400);
  }

  const added = await addDesignMediaAssetTx({
    userId,
    projectId: id,
    slug: parsed.slug,
    filename: parsed.filename,
    altText: parsed.altText,
    mimeType: parsed.mimeType,
    width: parsed.width,
    height: parsed.height,
    sizeBytes: parsed.sizeBytes,
    dataBase64: parsed.dataBase64,
  });

  if (!added.ok) {
    return apiError(
      added.code,
      added.message,
      added.code === "NOT_FOUND" ? 404 : 409,
    );
  }

  return NextResponse.json(
    { asset: added.asset },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}
