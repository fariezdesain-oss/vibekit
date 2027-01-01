import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { resolveDesignFoundationBySlug } from "@/db/repositories/design-foundations-repo";
import { listDesignMediaAssetsForProject } from "@/db/repositories/design-media-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { listDesignReferencesForProject } from "@/db/repositories/design-references-repo";
import { getProjectStructure } from "@/db/repositories/features-repo";
import {
  buildDesignExportZipAsync,
  ExportZipTooLargeError,
} from "@/design/export";
import { normalizeDesignPluginIds } from "@/design/plugins/registry";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { resolveDesignTokens } from "@/design/tokens";
import { apiError, isValidUuid } from "@/lib/api-response";
import { requireSession } from "@/lib/auth";
import { buildRateLimitHeaders, checkRateLimit } from "@/lib/ratelimit";
import { createChunkedByteStream } from "@/lib/stream-response";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const session = await requireSession({ disableCookieCache: true });
  if (!session) return apiError("UNAUTHORIZED", "Silakan masuk terlebih dahulu.", 401);

  const rate = await checkRateLimit(
    `designkit-export:${session.user.id}`,
    {
      limit: 15,
      window: "1 m",
      prefix: "vibekit:design:export",
    },
    { failClosedWhenConfigured: true, fallbackInMemory: true },
  );
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: {
          code: rate.unavailable ? "INTERNAL_ERROR" : "RATE_LIMITED",
          message: rate.unavailable
            ? "Layanan pembatasan laju sedang tidak tersedia. Coba lagi sebentar."
            : "Terlalu banyak permintaan ekspor ZIP. Tunggu sebentar lalu coba lagi.",
        },
      },
      {
        status: rate.unavailable ? 503 : 429,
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
    includeSandboxCode: true,
  });
  if (!summary || !summary.design) {
    return apiError("NOT_FOUND", "Desain tidak ditemukan.", 404);
  }

  const [foundation, references, structureData, mediaAssets] = await Promise.all([
    summary.design.foundationSlug
      ? resolveDesignFoundationBySlug(summary.design.foundationSlug)
      : Promise.resolve(null),
    listDesignReferencesForProject(session.user.id, id),
    getProjectStructure(session.user.id, id),
    listDesignMediaAssetsForProject(session.user.id, id),
  ]);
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
  let motionRuntimeCode: string | null = null;
  try {
    motionRuntimeCode = await readFile(
      path.join(process.cwd(), "public", "vk-motion-runtime.js"),
      "utf8",
    );
  } catch {
    motionRuntimeCode = null;
  }
  const enabledPlugins = normalizeDesignPluginIds(
    summary.design.tokensOverride?.enabledPlugins,
  );
  const pluginRuntimeChunks = await Promise.all(
    enabledPlugins.map(async (pluginId) => {
      try {
        return await readFile(
          path.join(process.cwd(), "public", "vk-plugins", `${pluginId}.js`),
          "utf8",
        );
      } catch {
        return "";
      }
    }),
  );
  const pluginRuntimeCode =
    pluginRuntimeChunks.filter(Boolean).join("\n") || null;
  let zipBytes: Uint8Array;
  try {
    zipBytes = await buildDesignExportZipAsync({
      projectTitle: summary.project.title,
      platform: summary.design.platform,
      foundation,
      customPalette: summary.design.tokensOverride?.customPalette ?? null,
      typography: summary.design.tokensOverride?.typography ?? null,
      uiStyle: summary.design.uiStyle,
      effectLevel,
      radiusPreset: summary.design.tokensOverride?.radiusPreset,
      featureNames,
      backgroundPattern: summary.design.tokensOverride?.backgroundPattern,
      backgroundPatternTone: summary.design.tokensOverride?.backgroundPatternTone,
      backgroundPatternCombo:
        summary.design.tokensOverride?.backgroundPatternCombo,
      pageBackgroundPatterns:
        summary.design.tokensOverride?.pageBackgroundPatterns,
      pageSurfaceModes: summary.design.tokensOverride?.pageSurfaceModes,
      designRead: summary.design.tokensOverride?.designRead,
      sandboxMode: summary.design.tokensOverride?.sandboxMode,
      sandboxDependencies: summary.design.tokensOverride?.sandboxDependencies,
      hasPrimaryOverride: Boolean(summary.design.tokensOverride?.primary),
      sharedCss: summary.design.tokensOverride?.sharedCss ?? null,
      enabledPlugins,
      pluginRuntimeCode,
      motionRuntimeCode,
      tokens,
      pages: summary.pages,
      userBrief: summary.design.userBrief,
      references,
      mediaAssets,
      designNotes: summary.design.designNotes,
      language: summary.project.language,
    });
  } catch (err) {
    if (err instanceof ExportZipTooLargeError) {
      return apiError("PAYLOAD_TOO_LARGE", err.message, 413);
    }
    throw err;
  }

  return new Response(createChunkedByteStream(zipBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="designkit-${summary.project.id.slice(0, 8)}.zip"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

