import { NextResponse } from "next/server";
import {
  deleteManualTaskTx,
  updateManualTaskTx,
} from "@/db/repositories/tasks-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import { dashboardUpdateTaskSchema, TASK_KEY_REGEX } from "@/lib/schemas/task";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const guard = await guardSameOriginSession(request);
  if (!guard.ok) {
    return guard.response;
  }

  const { id, key } = await context.params;
  if (!isValidUuid(id) || !TASK_KEY_REGEX.test(key)) {
    return apiError("VALIDATION_FAILED", "ID project atau key task tidak valid.", 400);
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = dashboardUpdateTaskSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data perubahan task tidak valid.",
      400,
    );
  }

  const updated = await updateManualTaskTx({
    userId: guard.userId,
    projectId: id,
    taskKey: key,
    patch: parsed.data,
  });

  if (!updated.ok) {
    if (updated.code === "VALIDATION_FAILED") {
      return apiError("VALIDATION_FAILED", updated.message, 400);
    }
    if (updated.code === "CONFLICT") {
      return apiError("CONFLICT", updated.message, 409);
    }
    return apiError("NOT_FOUND", "Task tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { task: updated.task },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const guard = await guardSameOriginSession(request);
  if (!guard.ok) {
    return guard.response;
  }

  const { id, key } = await context.params;
  if (!isValidUuid(id) || !TASK_KEY_REGEX.test(key)) {
    return apiError("VALIDATION_FAILED", "ID project atau key task tidak valid.", 400);
  }

  const deleted = await deleteManualTaskTx(guard.userId, id, key);
  if (!deleted) {
    return apiError("NOT_FOUND", "Task tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deleted: true, key: deleted.key },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

