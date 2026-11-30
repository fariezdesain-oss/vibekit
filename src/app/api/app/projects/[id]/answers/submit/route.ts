import { NextResponse } from "next/server";
import { submitAnswersTx } from "@/db/repositories/questions-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { guardSameOriginSession } from "@/lib/mutation-guard";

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

  const result = await submitAnswersTx(guard.userId, id);
  if (!result.ok) {
    if (result.code === "VALIDATION_FAILED") {
      return apiError(
        "VALIDATION_FAILED",
        "Jawab minimal 1 pertanyaan atau lewati semua pertanyaan terlebih dahulu.",
        400,
      );
    }
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { project: result.project },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

