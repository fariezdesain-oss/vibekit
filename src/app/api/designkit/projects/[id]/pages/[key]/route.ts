import { NextResponse } from "next/server";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import {
  clearDesignPageVersionsTx,
  getDesignPageWithVersions,
} from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { renderFrameHtml } from "@/design/render";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);

  const versionParam = new URL(request.url).searchParams.get("version");
  const version = versionParam ? Number(versionParam) : undefined;
  const [summary, data] = await Promise.all([
    getDesignProjectSummaryForUser(session.user.id, id),
    getDesignPageWithVersions(
      session.user.id,
      id,
      key,
      Number.isInteger(version) && (version ?? 0) > 0 ? version : undefined,
    ),
  ]);
  if (!summary || !data) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  let renderedHtml: string | null = null;
  if (data.html && summary.design) {
    const foundation = await resolveDesignFoundationBySlug(
      summary.design.foundationSlug,
    );
    if (foundation) {
      const tokens = resolveDesignTokens(
        foundation,
        summary.design.tokensOverride,
        summary.design.uiStyle,
      );
      renderedHtml = renderFrameHtml({
        sanitizedHtml: data.html,
        tokens,
        platform: summary.design.platform,
        uiStyle: summary.design.uiStyle,
        language: summary.project.language,
        includeInspector: true,
      }).html;
    }
  }

  return NextResponse.json({
    ...data,
    renderedHtml,
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, key } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }

  const versionId = new URL(request.url).searchParams.get("versionId");
  if (versionId !== null && !isValidUuid(versionId)) {
    return apiError("VALIDATION_FAILED", "ID versi tidak valid.", 400);
  }

  const cleared = await clearDesignPageVersionsTx({
    userId: session.user.id,
    projectId: id,
    pageKey: key,
    versionId: versionId ?? undefined,
  });

  if (!cleared.ok) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  return NextResponse.json({ deletedCount: cleared.deletedCount });
}

