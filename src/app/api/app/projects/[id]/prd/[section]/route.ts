import { NextResponse } from "next/server";
import {
  clearPrdSectionRevisionsTx,
  deletePrdRevisionTx,
  upsertPrdSectionTx,
} from "@/db/repositories/prd-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import {
  prdSectionEnumSchema,
  updatePrdDashboardSchema,
} from "@/lib/schemas/prd";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string; section: string }> },
) {
  const guard = await guardSameOriginSession(request);
  if (!guard.ok) {
    return guard.response;
  }

  const { id, section } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const parsedSection = prdSectionEnumSchema.safeParse(section);
  if (!parsedSection.success) {
    return apiError(
      "VALIDATION_FAILED",
      "Nama bagian PRD tidak valid.",
      400,
    );
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = updatePrdDashboardSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Konten PRD tidak valid.",
      400,
    );
  }

  const saved = await upsertPrdSectionTx({
    userId: guard.userId,
    projectId: id,
    section: parsedSection.data,
    content: parsed.data.content_markdown,
    updatedBy: "user",
  });

  if (!saved.ok) {
    if (saved.code === "FORBIDDEN_STAGE") {
      return apiError("FORBIDDEN_STAGE", saved.message, 409);
    }
    if (saved.code === "CONFLICT") {
      return apiError(
        "CONFLICT",
        "Terjadi konflik pembaruan PRD. Coba lagi.",
        409,
      );
    }
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json(
    {
      section: saved.section,
      version: saved.version,
      done: saved.done,
      missing: saved.missing,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; section: string }> },
) {
  const guard = await guardSameOriginSession(request);
  if (!guard.ok) {
    return guard.response;
  }

  const { id, section } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const parsedSection = prdSectionEnumSchema.safeParse(section);
  if (!parsedSection.success) {
    return apiError(
      "VALIDATION_FAILED",
      "Nama bagian PRD tidak valid.",
      400,
    );
  }

  const revisionId = new URL(request.url).searchParams.get("revisionId");
  if (revisionId !== null && !isValidUuid(revisionId)) {
    return apiError("VALIDATION_FAILED", "ID revisi tidak valid.", 400);
  }

  const res = revisionId
    ? await deletePrdRevisionTx({
        userId: guard.userId,
        projectId: id,
        section: parsedSection.data,
        revisionId,
      })
    : await clearPrdSectionRevisionsTx({
        userId: guard.userId,
        projectId: id,
        section: parsedSection.data,
      });

  if (!res.ok) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deletedCount: res.deletedCount },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

