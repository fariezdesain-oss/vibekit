import { NextResponse } from "next/server";
import {
  getLatestEventId,
  getProjectEventsAfter,
} from "@/db/repositories/events-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(
    `project-events:${session.user.id}`,
    {
      limit: 120,
      window: "1 m",
      prefix: "vibekit:events",
    },
    { fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak permintaan polling event. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "private, no-store",
          ...buildRateLimitHeaders(rate.resetAt),
        },
      },
    );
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
  if (url.searchParams.get("tail") === "1") {
    const latestEventId = await getLatestEventId(session.user.id, id);
    return NextResponse.json(
      {
        stage: project.stage,
        answersSubmittedAt: project.answersSubmittedAt,
        latestEventId,
        events: [],
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const afterRaw = url.searchParams.get("after");
  let afterId = 0;
  if (afterRaw !== null && afterRaw !== "") {
    if (!/^\d+$/.test(afterRaw)) {
      return apiError(
        "VALIDATION_FAILED",
        "Parameter after harus berupa angka bulat non-negatif.",
        400,
      );
    }
    const parsedAfter = Number(afterRaw);
    if (!Number.isSafeInteger(parsedAfter) || parsedAfter < 0) {
      return apiError(
        "VALIDATION_FAILED",
        "Parameter after di luar batas integer aman.",
        400,
      );
    }
    afterId = parsedAfter;
  }

  const events = await getProjectEventsAfter(session.user.id, id, afterId);
  const latestEventId = events[events.length - 1]?.id ?? afterId;
  return NextResponse.json(
    {
      stage: project.stage,
      answersSubmittedAt: project.answersSubmittedAt,
      latestEventId,
      events,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

