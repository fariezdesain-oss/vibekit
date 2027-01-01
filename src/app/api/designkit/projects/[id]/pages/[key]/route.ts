import { NextResponse } from "next/server";
import { buildMediaAssetDataUriMap } from "@/core/design-media";
import { resolveDesignPagePlatform } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { listDesignMediaAssetsForProject } from "@/db/repositories/design-media-repo";
import {
  clearDesignPageVersionsTx,
  getDesignPageWithVersions,
} from "@/db/repositories/design-pages-repo";
import { getDesignRenderContextForUser } from "@/db/repositories/design-projects-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import { renderFrameHtml } from "@/design/render";
import {
  renderOpenSandboxFrameHtml,
  validateAndCompileOpenSandboxCode,
} from "@/design/sandbox/open-sandbox";
import { resolveEffectivePagePattern } from "@/design/styles/catalog";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { guardUuidMutation } from "@/lib/mutation-guard";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import { kebabKeySchema } from "@/lib/schemas/design";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const rate = await checkRateLimit(
    `designkit-page-render:${session.user.id}`,
    {
      limit: 180,
      window: "1 m",
      prefix: "vibekit:design:page-render",
    },
    { fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak permintaan pratinjau halaman. Tunggu sebentar lalu coba lagi.",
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

  const { id, key } = await context.params;
  if (!isValidUuid(id)) return apiError("VALIDATION_FAILED", "ID project tidak valid.", 400);
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const reqUrl = new URL(request.url);
  const versionParam = reqUrl.searchParams.get("version");
  const canvasMode = reqUrl.searchParams.get("canvasMode") === "1";
  const sandboxLive = reqUrl.searchParams.get("sandboxLive") === "1";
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
  const [summary, data, structureData, mediaAssets] = await Promise.all([
    getDesignRenderContextForUser(session.user.id, id),
    getDesignPageWithVersions(session.user.id, id, parsedKey.data, version),
    getProjectStructure(session.user.id, id),
    listDesignMediaAssetsForProject(session.user.id, id, {
      includeModels: sandboxLive,
    }),
  ]);
  if (!summary || !data) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  let renderedHtml: string | null = null;
  let sandboxError: string | null = null;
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
      const pagePlatform = resolveDesignPagePlatform(
        data.page.platform,
        summary.design.platform,
      );
      const isOpenSandboxProject =
        summary.design.uiStyle === "custom" &&
        summary.design.tokensOverride?.sandboxMode === "open_sandbox";
      if (sandboxLive && isOpenSandboxProject && data.sandboxCode) {
        const compiled = validateAndCompileOpenSandboxCode(data.sandboxCode);
        if (compiled.ok) {
          renderedHtml = renderOpenSandboxFrameHtml({
            compiledJs: compiled.compiledJs,
            tokens,
            platform: pagePlatform,
            sharedCss: summary.design.tokensOverride?.sharedCss ?? null,
            sandboxDependencies:
              summary.design.tokensOverride?.sandboxDependencies ?? null,
            mediaAssets: buildMediaAssetDataUriMap(mediaAssets, {
              includeModels: true,
            }),
            language: summary.project.language,
            includeInspector: true,
          }).html;
        } else {
          sandboxError = compiled.message;
        }
      }
      if (!renderedHtml) {
        const effectivePagePattern = resolveEffectivePagePattern({
          uiStyle: summary.design.uiStyle,
          tokensOverride: summary.design.tokensOverride,
          pageKey: parsedKey.data,
        });
        renderedHtml = renderFrameHtml({
          sanitizedHtml: data.html,
          tokens,
          platform: pagePlatform,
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
          mediaAssets: buildMediaAssetDataUriMap(mediaAssets, {
            includeModels: false,
          }),
          language: summary.project.language,
          includeInspector: true,
          canvasMode,
        }).html;
      }
    }
  }

  const { html: _pageHtml, sandboxCode: _pageSandboxCode, ...pageMeta } =
    data.page;
  void _pageHtml;
  void _pageSandboxCode;

  return NextResponse.json(
    {
      ...data,
      page: pageMeta,
      html: canvasMode ? null : data.html,
      sandboxCode: canvasMode ? null : data.sandboxCode,
      versions: data.versions.map((v) => ({
        id: v.id,
        version: v.version,
        summary: v.summary,
        createdAt: v.createdAt,
        lint: v.lint,
      })),
      hasSandboxCode: Boolean(data.sandboxCode),
      sandboxError,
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
  const guard = await guardUuidMutation(request, context, {
    keyPrefix: "designkit-page-delete",
    limit: 30,
    prefix: "vibekit:design:page:delete",
    rateLimitMessage:
      "Terlalu banyak permintaan penghapusan riwayat halaman. Tunggu sebentar lalu coba lagi.",
    invalidIdMessage: "ID project tidak valid.",
  });
  if (!guard.ok) return guard.response;

  const { key } = await context.params;
  const parsedKey = kebabKeySchema.safeParse(key);
  if (!parsedKey.success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }

  const versionId = new URL(request.url).searchParams.get("versionId");
  if (versionId !== null && !isValidUuid(versionId)) {
    return apiError("VALIDATION_FAILED", "ID versi tidak valid.", 400);
  }

  const cleared = await clearDesignPageVersionsTx({
    userId: guard.userId,
    projectId: guard.id,
    pageKey: parsedKey.data,
    versionId: versionId ?? undefined,
  });

  if (!cleared.ok) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  return NextResponse.json(
    { deletedCount: cleared.deletedCount },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

