import { NextResponse } from "next/server";
import {
  MAX_DESIGN_MEDIA_BYTES,
  validateAndExtractDesignMediaAsset,
} from "@/core/design-media";
import {
  addDesignMediaAssetTx,
  listDesignMediaAssetMetaForProject,
} from "@/db/repositories/design-media-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { readFormDataWithLimit } from "@/lib/multipart-limit";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export const runtime = "nodejs";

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
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError(
      "FORBIDDEN",
      "Permintaan unggah dari origin lain ditolak.",
      403,
    );
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(`design-media:${session.user.id}`, {
    limit: 30,
    window: "1 m",
    prefix: "vibekit:design:media",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak unggahan aset media. Coba lagi sebentar.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const maxBodyBytes = MAX_DESIGN_MEDIA_BYTES + 256 * 1024;
  const contentLengthRaw = request.headers.get("content-length");
  if (contentLengthRaw) {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > maxBodyBytes) {
      return apiError(
        "VALIDATION_FAILED",
        "Ukuran file melebihi batas maksimal 512 KB.",
        413,
      );
    }
  }

  const project = await getProjectForUser(session.user.id, id);
  if (!project) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const formResult = await readFormDataWithLimit(request, maxBodyBytes);
  if (!formResult.ok) {
    if (formResult.reason === "too_large") {
      return apiError(
        "VALIDATION_FAILED",
        "Ukuran file melebihi batas maksimal 512 KB.",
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
      "Pilih satu file gambar (PNG, JPEG, atau WebP).",
      400,
    );
  }

  if (file.size > MAX_DESIGN_MEDIA_BYTES) {
    return apiError(
      "VALIDATION_FAILED",
      `Gambar "${file.name}" melebihi batas maksimal 512 KB.`,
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
    userId: session.user.id,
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

  return NextResponse.json({ asset: added.asset }, { status: 201 });
}
