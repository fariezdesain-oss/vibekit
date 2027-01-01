import { NextResponse } from "next/server";
import { buildMediaAssetDataUriMap } from "@/core/design-media";
import { resolveDesignPagePlatform } from "@/core/design-state";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { listDesignMediaAssetsForProject } from "@/db/repositories/design-media-repo";
import { getDesignPageWithVersions } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import {
  buildPlannedFallbackHtml,
  renderStandalonePageHtml,
  sanitizeExportPageKey,
} from "@/design/export";
import { resolveEffectivePagePattern } from "@/design/styles/catalog";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import { kebabKeySchema } from "@/lib/schemas/design";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; key: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const rate = await checkRateLimit(
    `designkit-export-html:${session.user.id}`,
    {
      limit: 30,
      window: "1 m",
      prefix: "vibekit:design:export-html",
    },
    { fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "RATE_LIMITED",
          message: "Terlalu banyak permintaan ekspor HTML. Tunggu sebentar lalu coba lagi.",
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

  const cleanKey = key.replace(/\.html$/i, "");
  if (!kebabKeySchema.safeParse(cleanKey).success) {
    return apiError("VALIDATION_FAILED", "Key halaman tidak valid.", 400);
  }
  const [summary, pageData, structureData, mediaAssets] = await Promise.all([
    getDesignProjectSummaryForUser(session.user.id, id, { includeHtml: false }),
    getDesignPageWithVersions(session.user.id, id, cleanKey),
    getProjectStructure(session.user.id, id),
    listDesignMediaAssetsForProject(session.user.id, id, {
      includeModels: false,
    }),
  ]);
  const mediaAssetMap = buildMediaAssetDataUriMap(mediaAssets, {
    includeModels: false,
  });

  if (!summary || !summary.design || !pageData) {
    return apiError("NOT_FOUND", "Halaman desain tidak ditemukan.", 404);
  }

  const foundation = summary.design.foundationSlug
    ? await resolveDesignFoundationBySlug(summary.design.foundationSlug)
    : null;
  if (summary.design.foundationSlug && !foundation) {
    return apiError("NOT_FOUND", "Palet warna desain tidak ditemukan.", 404);
  }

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
  const sanitizedHtml =
    pageData.html && pageData.html.trim().length > 0
      ? pageData.html
      : buildPlannedFallbackHtml(pageData.page.title, pageData.page.purpose);
  const effectivePagePattern = resolveEffectivePagePattern({
    uiStyle: summary.design.uiStyle,
    tokensOverride: summary.design.tokensOverride,
    pageKey: cleanKey,
  });
  const html = renderStandalonePageHtml({
    sanitizedHtml,
    tokens,
    platform: resolveDesignPagePlatform(
      pageData.page.platform,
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
    mediaAssets: mediaAssetMap,
    language: summary.project.language,
  });

  const safeFilename = sanitizeExportPageKey(cleanKey);
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeFilename}.html"`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; script-src 'none'",
      "Cache-Control": "private, no-store",
    },
  });
}

