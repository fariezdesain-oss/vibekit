import { NextResponse } from "next/server";
import {
  compileFullPrdMarkdown,
  listPrdForProject,
} from "@/db/repositories/prd-repo";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const rate = await checkRateLimit(
    `prd-export:${session.user.id}`,
    {
      limit: 30,
      window: "1 m",
      prefix: "vibekit:prd:export",
    },
    { fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak permintaan ekspor PRD. Tunggu sebentar lalu coba lagi.",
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

  const data = await listPrdForProject(session.user.id, id);
  if (!data) {
    return apiError("NOT_FOUND", "Project tidak ditemukan.", 404);
  }

  const markdown = compileFullPrdMarkdown(data.project.title, data.sections);
  const safeFilename = data.project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "prd";

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}-prd.md"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

