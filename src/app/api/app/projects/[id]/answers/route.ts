import { NextResponse } from "next/server";
import { upsertAnswerTx } from "@/db/repositories/questions-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import { saveAnswerItemSchema } from "@/lib/schemas/questions";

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

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = saveAnswerItemSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Format jawaban tidak valid.",
      400,
    );
  }

  const saved = await upsertAnswerTx(guard.userId, id, parsed.data);
  if (!saved.ok) {
    if (saved.code === "VALIDATION_FAILED") {
      return apiError("VALIDATION_FAILED", saved.message, 400);
    }
    return apiError(
      "NOT_FOUND",
      "Project atau pertanyaan tidak ditemukan.",
      404,
    );
  }

  return NextResponse.json(
    { answer: saved.answer },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

