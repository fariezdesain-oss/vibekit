import { NextResponse } from "next/server";
import {
  createProjectTx,
  listProjectsForUser,
} from "@/db/repositories/projects-repo";
import { getTemplateBySlug } from "@/db/repositories/templates-repo";
import { apiError } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardSameOriginSession } from "@/lib/mutation-guard";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import {
  CREATE_PROJECT_MAX_BODY_BYTES,
  createWebProjectSchema,
} from "@/lib/schemas/project";
import { readRequestTextWithLimit } from "@/mcp/http-body";

export async function GET() {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const projects = await listProjectsForUser(session.user.id, 50);
  return NextResponse.json(
    { projects },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function POST(request: Request) {
  const guard = await guardSameOriginSession(request);
  if (!guard.ok) {
    return guard.response;
  }

  const rate = await checkRateLimit(`project-create:${guard.userId}`, {
    limit: 30,
    window: "1 m",
    prefix: "vibekit:projects:create",
  });
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak pembuatan project. Tunggu sebentar lalu coba lagi.",
        },
      },
      { status: 429, headers: buildRateLimitHeaders(rate.resetAt) },
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (
      Number.isFinite(contentLength) &&
      contentLength > CREATE_PROJECT_MAX_BODY_BYTES
    ) {
      return apiError(
        "VALIDATION_FAILED",
        "Ukuran data ide melebihi batas maksimal 512 KB.",
        413,
      );
    }
  }

  const bodyRead = await readRequestTextWithLimit(
    request,
    CREATE_PROJECT_MAX_BODY_BYTES,
  );
  if (!bodyRead.ok) {
    return apiError(
      "VALIDATION_FAILED",
      "Ukuran data ide melebihi batas maksimal 512 KB.",
      413,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(bodyRead.text);
  } catch {
    return apiError("VALIDATION_FAILED", "Body JSON tidak valid.", 400);
  }

  const parsed = createWebProjectSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_FAILED",
      parsed.error.issues[0]?.message ?? "Data project tidak valid.",
      400,
    );
  }

  if (parsed.data.template_slug) {
    const tpl = await getTemplateBySlug(parsed.data.template_slug);
    if (!tpl) {
      return apiError(
        "VALIDATION_FAILED",
        "Template starter tidak ditemukan.",
        400,
      );
    }
  }

  const created = await createProjectTx({
    userId: guard.userId,
    idea: parsed.data.idea,
    title: parsed.data.title,
    language: parsed.data.language,
    stage: "idea",
    platforms: parsed.data.platforms,
    storageMode: parsed.data.storage_mode ?? null,
    templateSlug: parsed.data.template_slug ?? null,
  });

  if (!created.ok) {
    return apiError(
      created.code,
      created.code === "CONFLICT"
        ? "Terjadi konflik pembuatan project. Coba lagi."
        : "Batas maksimal 10 project per akun telah tercapai.",
      409,
    );
  }

  return NextResponse.json(
    { project: created.project },
    { status: 201, headers: { "Cache-Control": "private, no-store" } },
  );
}

