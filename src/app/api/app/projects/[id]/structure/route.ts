import { NextResponse } from "next/server";
import { validateStructureInput } from "@/core/structure-validator";
import {
  getProjectStructure,
  replaceProjectStructureTx,
} from "@/db/repositories/features-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import { dashboardStructureSchema } from "@/lib/schemas/structure";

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

  const structure = await getProjectStructure(session.user.id, id);
  if (!structure) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json(
    {
      summary: structure.summary,
      features: structure.features,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const guard = await guardSameOriginSession(request);
  if (!guard.ok) {
    return guard.response;
  }

  const { id } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const bodyResult = await parseJsonBody(request, 524_288);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = dashboardStructureSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Struktur fitur tidak valid.",
      400,
    );
  }

  const domainCheck = validateStructureInput(parsed.data);
  if (!domainCheck.valid) {
    return apiError("VALIDATION_FAILED", domainCheck.errors[0]!, 400);
  }

  const saved = await replaceProjectStructureTx({
    userId: guard.userId,
    projectId: id,
    summary: parsed.data.summary,
    features: parsed.data.features,
    source: "user",
  });

  if (!saved.ok) {
    if (saved.code === "FORBIDDEN_STAGE") {
      return apiError("FORBIDDEN_STAGE", saved.message, 409);
    }
    if (saved.code === "CONFLICT") {
      return apiError(
        "CONFLICT",
        "Terjadi konflik pembaruan struktur fitur. Coba lagi.",
        409,
      );
    }
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json(
    {
      project: saved.project,
      featureCount: saved.featureCount,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

