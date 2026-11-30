import { NextResponse } from "next/server";
import { approveProjectGateTx } from "@/db/repositories/projects-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import { approveProjectGateSchema } from "@/lib/schemas/project";

export async function POST(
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
    guard.userId,
    id,
    parsed.data.gate,
  );
  if (!updated) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }
  if ("ok" in updated && !updated.ok) {
    return apiError(updated.code, updated.message, 409);
  }

  return NextResponse.json(
    { project: updated },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
