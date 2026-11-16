import { NextResponse } from "next/server";
import { getProjectEventsAfter } from "@/db/repositories/events-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function GET(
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

  const project = await getProjectForUser(session.user.id, id);
  if (!project) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const url = new URL(request.url);
  const afterRaw = url.searchParams.get("after");
  const afterId = afterRaw ? Math.max(0, Number.parseInt(afterRaw, 10) || 0) : 0;

  const events = await getProjectEventsAfter(session.user.id, id, afterId);
  return NextResponse.json({
    stage: project.stage,
    answersSubmittedAt: project.answersSubmittedAt,
    events,
  });
}

