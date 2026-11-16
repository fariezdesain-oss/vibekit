import { NextResponse } from "next/server";
import {
  deleteProjectForUser,
  getProjectForUser,
  updateProjectTitleTx,
} from "@/db/repositories/projects-repo";
import { listQuestionsWithAnswers } from "@/db/repositories/questions-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { updateProjectTitleSchema } from "@/lib/schemas/project";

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

  const questionsData = await listQuestionsWithAnswers(session.user.id, id);
  return NextResponse.json({
    project,
    questions: questionsData?.items ?? [],
  });
}

export async function PATCH(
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

  const parsed = updateProjectTitleSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Judul tidak valid.",
      400,
    );
  }

  const updated = await updateProjectTitleTx(
    session.user.id,
    id,
    parsed.data.title,
  );
  if (!updated) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json({ project: updated });
}

export async function DELETE(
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

  const deleted = await deleteProjectForUser(session.user.id, id);
  if (!deleted) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json({ deleted: true, id: deleted.id });
}

