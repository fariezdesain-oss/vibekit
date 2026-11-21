import { NextResponse } from "next/server";
import { approveProjectGateTx } from "@/db/repositories/projects-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { approveProjectGateSchema } from "@/lib/schemas/project";

export async function POST(
  request: Request,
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

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = approveProjectGateSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Gate persetujuan tidak valid.",
      400,
    );
  }

  const updated = await approveProjectGateTx(
    session.user.id,
    id,
    parsed.data.gate,
  );
  if (!updated) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }
  if ("ok" in updated && !updated.ok) {
    return apiError(updated.code, updated.message, 409);
  }

  return NextResponse.json({ project: updated });
}
