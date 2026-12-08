import { NextResponse } from "next/server";
import {
  formatReferenceBytes,
  MAX_DESIGN_REFERENCE_BYTES,
  MAX_DESIGN_REFERENCES,
  validateAndExtractReferenceFile,
} from "@/core/design-references";
import {
  addDesignReferencesTx,
  listDesignReferenceMetaForProject,
} from "@/db/repositories/design-references-repo";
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

  const references = await listDesignReferenceMetaForProject(
    session.user.id,
    id,
  );
  return NextResponse.json(
    { references },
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

  const rate = await checkRateLimit(`design-reference:${session.user.id}`, {
    limit: 30,
    window: "1 m",
    prefix: "vibekit:design:references",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak unggahan referensi desain. Tunggu sebentar lalu coba lagi.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
    );
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const maxRequestBytes = MAX_DESIGN_REFERENCES * MAX_DESIGN_REFERENCE_BYTES + 2 * 1024 * 1024;
  const contentLengthRaw = request.headers.get("content-length");
  if (contentLengthRaw) {
    const contentLength = Number(contentLengthRaw);
    if (Number.isFinite(contentLength) && contentLength > maxRequestBytes) {
      return apiError(
        "VALIDATION_FAILED",
        `Ukuran total unggahan melebihi batas maksimal ${formatReferenceBytes(maxRequestBytes)}.`,
        413,
      );
    }
  }

  const project = await getProjectForUser(session.user.id, id);
  if (!project) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const formResult = await readFormDataWithLimit(request, maxRequestBytes);
  if (!formResult.ok) {
    if (formResult.reason === "too_large") {
      return apiError(
        "VALIDATION_FAILED",
        `Ukuran total unggahan melebihi batas maksimal ${formatReferenceBytes(maxRequestBytes)}.`,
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

  const rawEntries = [
    ...formData.getAll("files"),
    ...formData.getAll("file"),
  ].filter((entry): entry is File => entry instanceof File);

  if (rawEntries.length === 0) {
    return apiError(
      "VALIDATION_FAILED",
      "Pilih minimal satu file referensi untuk diunggah.",
      400,
    );
  }

  if (rawEntries.length > MAX_DESIGN_REFERENCES) {
    return apiError(
      "VALIDATION_FAILED",
      `Maksimal ${MAX_DESIGN_REFERENCES} file referensi dapat diunggah per project.`,
      400,
    );
  }

  const parsedFiles = [];
  for (const file of rawEntries) {
    if (file.size > MAX_DESIGN_REFERENCE_BYTES) {
      return apiError(
        "VALIDATION_FAILED",
        `File "${file.name || "referensi"}" (${formatReferenceBytes(file.size)}) melebihi batas maksimal 2 MB per file.`,
        400,
      );
    }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const parsed = validateAndExtractReferenceFile({
      filename: file.name || "referensi",
      mimeType: file.type,
      bytes,
    });
    if (!parsed.ok) {
      return apiError("VALIDATION_FAILED", parsed.message, 400);
    }
    parsedFiles.push(parsed);
  }

  const added = await addDesignReferencesTx({
    userId: session.user.id,
    projectId: id,
    files: parsedFiles.map((parsed) => ({
      filename: parsed.filename,
      mimeType: parsed.mimeType,
      kind: parsed.kind,
      sizeBytes: parsed.sizeBytes,
      dataBase64: parsed.dataBase64,
      textContent: parsed.textContent,
    })),
  });

  if (!added.ok) {
    const status = added.code === "NOT_FOUND" ? 404 : 409;
    return apiError(added.code, added.message, status);
  }

  return NextResponse.json(
    {
      reference: added.references[0],
      references: added.references,
    },
    { status: 201 },
  );
}
