import { NextResponse } from "next/server";
import { resolveDesignPagePlatform } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import {
  clearDesignPageVersionsTx,
  getDesignPageWithVersions,
} from "@/db/repositories/design-pages-repo";
import { getDesignRenderContextForUser } from "@/db/repositories/design-projects-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { renderFrameHtml } from "@/design/render";
import { resolveEffectivePagePattern } from "@/design/styles/catalog";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { verifySameOriginMutation } from "@/lib/csrf";
import { kebabKeySchema } from "@/lib/schemas/design";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession();
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const reqUrl = new URL(request.url);
  const versionParam = reqUrl.searchParams.get("version");
  const canvasMode = reqUrl.searchParams.get("canvasMode") === "1";
  let version: number | undefined;
  if (versionParam !== null) {
    if (!/^[1-9]\d*$/.test(versionParam)) {
      return apiError(
        "VALIDATION_FAILED",
        "Parameter version harus berupa bilangan bulat positif.",
        400,
      );
    }
    version = Number(versionParam);
  }
  const [summary, data, structureData] = await Promise.all([
    getDesignRenderContextForUser(session.user.id, id),
    getDesignPageWithVersions(session.user.id, id, parsedKey.data, version),
    getProjectStructure(session.user.id, id),
  ]);
  if (!summary || !data) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  let renderedHtml: string | null = null;
  if (data.html && summary.design) {
    const foundation = summary.design.foundationSlug
      ? await resolveDesignFoundationBySlug(summary.design.foundationSlug)
      : null;
    if (!summary.design.foundationSlug || foundation) {
      const featureNames = (structureData?.features ?? []).map((f) => f.title);
      const effectLevel = resolveEffectiveEffectLevel({
        explicitLevel: summary.design.tokensOverride?.effectLevel,
        featureNames,
      });
      const tokens = resolveDesignTokens(
        foundation,
        summary.design.tokensOverride,
        summary.design.uiStyle,
      );
      const effectivePagePattern = resolveEffectivePagePattern({
        uiStyle: summary.design.uiStyle,
        tokensOverride: summary.design.tokensOverride,
        pageKey: parsedKey.data,
      });
      renderedHtml = renderFrameHtml({
        sanitizedHtml: data.html,
        tokens,
        platform: resolveDesignPagePlatform(
          data.page.platform,
          summary.design.platform,
        ),
        uiStyle: summary.design.uiStyle,
        effectLevel,
        radiusPreset: summary.design.tokensOverride?.radiusPreset,
        backgroundPattern: effectivePagePattern.pattern.id,
        backgroundPatternTone: effectivePagePattern.tone,
        hasCustomPalette: Boolean(
          foundation || summary.design.tokensOverride?.customPalette,
        ),
        hasPrimaryOverride: Boolean(summary.design.tokensOverride?.primary),
        sharedCss: summary.design.tokensOverride?.sharedCss ?? null,
        language: summary.project.language,
        includeInspector: true,
        canvasMode,
      }).html;
    }
  }

  return NextResponse.json(
    {
      ...data,
      openComments:
        "openComments" in data && typeof data.openComments === "number"
          ? data.openComments
          : 0,
      renderedHtml,
    },
    {
      headers: {
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  if (!verifySameOriginMutation(request.headers, request)) {
    return apiError("FORBIDDEN", "Permintaan dari origin lain ditolak.", 403);
  }

  const session = await requireSession({ disableCookieCache: true });
  if (!session) {
    return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);
  }

  const { id, key } = await context.params;
  if (!isValidUuid(id)) {
    return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  }
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const versionId = new URL(request.url).searchParams.get("versionId");
  if (versionId !== null && !isValidUuid(versionId)) {
    return apiError("VALIDATION_FAILED", "ID versi tidak valid.", 400);
  }

  const cleared = await clearDesignPageVersionsTx({
    userId: session.user.id,
    projectId: id,
    pageKey: parsedKey.data,
    versionId: versionId ?? undefined,
  });

  if (!cleared.ok) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  return NextResponse.json({ deletedCount: cleared.deletedCount });
}

