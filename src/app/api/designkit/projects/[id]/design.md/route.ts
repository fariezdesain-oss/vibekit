import { NextResponse } from "next/server";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferenceMetaForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const rate = await checkRateLimit(
    `designkit-design-md:${session.user.id}`,
    {
      limit: 30,
      window: "1 m",
      prefix: "vibekit:design:design-md",
    },
    { fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak permintaan ekspor DESIGN.md. Tunggu sebentar lalu coba lagi.",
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
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const summary = await getDesignProjectSummaryForUser(session.user.id, id, {
    includeHtml: false,
  });
  if (!summary || !summary.design) {
    return apiError("NOT_FOUND", "Desain tidak ditemukan.", 404);
  }

  const [foundation, references, structureData] = await Promise.all([
    summary.design.foundationSlug
      ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
      : Promise.resolve(null),
    listDesignReferenceMetaForProject(session.user.id, id),
    getProjectStructure(session.user.id, id),
  ]);
  if (summary.design.foundationSlug && !foundation) {
    return apiError("NOT_FOUND", "Palet warna desain tidak ditemukan.", 404);
  }

  const { designMd: markdown } = buildResolvedDesignArtifacts({
    projectTitle: summary.project.title,
    platform: summary.design.platform,
    foundation,
    uiStyle: summary.design.uiStyle,
    tokensOverride: summary.design.tokensOverride,
    featureNames: (structureData?.features ?? []).map((f) => f.title),
    pages: summary.pages,
    userBrief: summary.design.userBrief,
    references,
    designNotes: summary.design.designNotes,
  });

  return new Response(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="DESIGN.md"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

