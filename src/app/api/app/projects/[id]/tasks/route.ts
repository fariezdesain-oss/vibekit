import { NextResponse } from "next/server";
import {
  bulkDeleteTasksTx,
  bulkUpdateTaskStatusTx,
  createManualTaskTx,
  listTasksForProject,
} from "@/db/repositories/tasks-repo";
import { apiError, isValidUuid, parseJsonBody } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import {
  dashboardBulkDeleteTasksSchema,
  dashboardBulkTasksSchema,
  dashboardCreateTaskSchema,
} from "@/lib/schemas/task";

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

  const data = await listTasksForProject(session.user.id, id);
  if (!data) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json({
    tasks: data.tasks,
    counts: data.counts,
  });
}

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

  const parsed = dashboardCreateTaskSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data task tidak valid.",
      400,
    );
  }

  const created = await createManualTaskTx({
    userId: session.user.id,
    projectId: id,
    item: parsed.data,
  });

  if (!created.ok) {
    if (created.code === "VALIDATION_FAILED") {
      return apiError("VALIDATION_FAILED", created.message, 400);
    }
    if (created.code === "QUOTA_EXCEEDED" || created.code === "CONFLICT") {
      return apiError(created.code, created.message, 409);
    }
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json({ task: created.task }, { status: 201 });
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

  const parsed = dashboardBulkTasksSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data pembaruan massal tidak valid.",
      400,
    );
  }

  const result = await bulkUpdateTaskStatusTx({
    userId: session.user.id,
    projectId: id,
    keys: parsed.data.keys,
    status: parsed.data.status,
  });

  if (!result.ok) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json({ updatedCount: result.updatedCount });
}

export async function DELETE(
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

  const parsed = dashboardBulkDeleteTasksSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Daftar key task tidak valid.",
      400,
    );
  }

  const result = await bulkDeleteTasksTx({
    userId: session.user.id,
    projectId: id,
    keys: parsed.data.keys,
  });

  if (!result.ok) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  return NextResponse.json({ deletedCount: result.deletedCount });
}

