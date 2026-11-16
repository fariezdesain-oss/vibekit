import { NextResponse } from "next/server";
import { submitAnswersTx } from "@/db/repositories/questions-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function POST(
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

  const result = await submitAnswersTx(session.user.id, id);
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

  return NextResponse.json({ project: result.project });
}

