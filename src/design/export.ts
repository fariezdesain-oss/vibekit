import { strToU8, zip, zipSync } from "fflate";
import {
  buildMediaAssetDataUriMap,
  isDesignMediaModelMimeType,
  mimeTypeToExtension,
  resolveVkAssetUrisInHtml,
  type DesignMediaAssetRecord,
} from "@/core/design-media";
import { resolveDesignPagePlatform } from "@/core/design-state";
import type { DesignReferenceRecord } from "@/core/design-references";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  renderCustomStyleReferenceHtml,
  renderFrameHtml,
} from "@/design/render";
import { buildFigmaVariablesJson } from "@/design/figma-tokens";
import { buildClientPrototypeViewerHtml } from "@/design/prototype-viewer";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import {
  resolveEffectivePagePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import { extractPrimaryFontName } from "@/design/typography";
import type {
  DesignBackgroundPatternTone,
  DesignCustomPalette,
  DesignCustomTypography,
  DesignEffectLevel,
  DesignPagePatternEntry,
  DesignPagePlatform,
  DesignPlatform,
  DesignRadiusPreset,
  DesignSandboxMode,
  DesignSurfaceMode,
} from "@/lib/schemas/design";

export class ExportZipTooLargeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExportZipTooLargeError";
  }
}

export interface ExportDesignPageInput {
  key: string;
  title: string;
  route: string;
  purpose: string;
  platform?: DesignPagePlatform | null;
  status: string;
  version: number;
  html: string | null;
  sandboxCode?: string | null;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildPlannedFallbackHtml(title: string, purpose: string): string {
  return `<main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(purpose)}</p></main>`;
}

export function sanitizeExportPageKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "") || "page";
}

export function renderStandalonePageHtml(params: {
  sanitizedHtml: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  uiStyle?: DesignUiStyleSelection | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  sharedCss?: string | null;
  mediaAssets?: Readonly<Record<string, string>>;
  allowSelfImages?: boolean;
  language?: string;
}): string {
  return renderFrameHtml({
    sanitizedHtml: params.sanitizedHtml,
    tokens: params.tokens,
    platform: params.platform,
    uiStyle: params.uiStyle,
    effectLevel: params.effectLevel,
    radiusPreset: params.radiusPreset,
    backgroundPattern: params.backgroundPattern,
    backgroundPatternTone: params.backgroundPatternTone,
    hasCustomPalette: params.hasCustomPalette,
    hasPrimaryOverride: params.hasPrimaryOverride,
    sharedCss: params.sharedCss,
    mediaAssets: params.mediaAssets,
    allowSelfImages: params.allowSelfImages,
    language: params.language,
    includeInspector: false,
  }).html;
}

const MAX_EXPORT_ZIP_UNCOMPRESSED_BYTES = 128 * 1024 * 1024;

export interface BuildDesignExportZipParams {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed | null | undefined;
  customPalette?: DesignCustomPalette | null;
  typography?: DesignCustomTypography | null;
  uiStyle?: DesignUiStyleSelection | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  featureNames?: readonly string[];
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  backgroundPatternCombo?: readonly DesignPagePatternEntry[] | null;
  pageBackgroundPatterns?: Readonly<Record<string, DesignPagePatternEntry>> | null;
  pageSurfaceModes?: Readonly<Record<string, DesignSurfaceMode>> | null;
  designRead?: string | null;
  sandboxMode?: DesignSandboxMode | null;
  sandboxDependencies?: Readonly<Record<string, string>> | null;
  hasPrimaryOverride?: boolean;
  sharedCss?: string | null;
  enabledPlugins?: readonly string[] | null;
  pluginRuntimeCode?: string | null;
  motionRuntimeCode?: string | null;
  tokens: DesignTokens;
  pages: readonly ExportDesignPageInput[];
  userBrief?: string | null;
  references?: ReadonlyArray<
    Pick<DesignReferenceRecord, "filename" | "kind" | "mimeType" | "sizeBytes">
  >;
  mediaAssets?: readonly DesignMediaAssetRecord[];
  designNotes?: string | null;
  language?: string;
}

function buildDesignExportZipFiles(
  params: BuildDesignExportZipParams,
): Record<string, Uint8Array> {
  const tokensOverride = {
    ...(params.tokens.mode ? { colorMode: params.tokens.mode } : {}),
    ...(params.customPalette ? { customPalette: params.customPalette } : {}),
    ...(params.typography ? { typography: params.typography } : {}),
    ...(params.hasPrimaryOverride ? { primary: params.tokens.color.primary } : {}),
    ...(params.effectLevel ? { effectLevel: params.effectLevel } : {}),
    ...(params.radiusPreset ? { radiusPreset: params.radiusPreset } : {}),
    ...(params.sharedCss?.trim() ? { sharedCss: params.sharedCss.trim() } : {}),
    ...(params.enabledPlugins?.length
      ? { enabledPlugins: [...params.enabledPlugins] as import("@/design/plugins/registry").DesignPluginId[] }
      : {}),
    ...(params.backgroundPattern ? { backgroundPattern: params.backgroundPattern } : {}),
    ...(params.backgroundPatternTone
      ? { backgroundPatternTone: params.backgroundPatternTone }
      : {}),
    ...(params.backgroundPatternCombo?.length
      ? { backgroundPatternCombo: [...params.backgroundPatternCombo] }
      : {}),
    ...(params.pageBackgroundPatterns
      ? { pageBackgroundPatterns: { ...params.pageBackgroundPatterns } }
      : {}),
    ...(params.pageSurfaceModes
      ? { pageSurfaceModes: { ...params.pageSurfaceModes } }
      : {}),
    ...(params.designRead ? { designRead: params.designRead } : {}),
    ...(params.sandboxMode ? { sandboxMode: params.sandboxMode } : {}),
    ...(params.sandboxDependencies
      ? { sandboxDependencies: { ...params.sandboxDependencies } }
      : {}),
  };

  const artifacts = buildResolvedDesignArtifacts({
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation,
    uiStyle: params.uiStyle,
    tokensOverride,
    featureNames: params.featureNames,
    pages: params.pages,
    userBrief: params.userBrief,
    references: params.references,
    designNotes: params.designNotes,
  });

  const {
    isCustomStyle,
    uiStyleSelection,
    styleDef,
    activePattern,
    defaultPatternTone,
    effectLevel,
    designMd,
  } = artifacts;
  const hasCustomPalette = Boolean(params.foundation || params.customPalette);

  const usedSafeKeys = new Set<string>();
  const resolvedPages = params.pages.map((p) => {
    const baseKey = sanitizeExportPageKey(p.key);
    let uniqueKey = baseKey;
    let suffix = 2;
    while (usedSafeKeys.has(uniqueKey)) {
      uniqueKey = `${baseKey}-${suffix}`;
      suffix += 1;
    }
    usedSafeKeys.add(uniqueKey);
    const pagePat = resolveEffectivePagePattern({
      uiStyle: uiStyleSelection,
      tokensOverride,
      pageKey: p.key,
    });
    return { page: p, safeKey: uniqueKey, pagePat };
  });

  const manifest = {
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation?.slug ?? null,
    customPalette: params.customPalette ?? null,
    uiStyle: uiStyleSelection,
    uiStyleName: isCustomStyle
      ? "Bebas (Arahan & Referensi)"
      : styleDef.name,
    typography: {
      display: extractPrimaryFontName(params.tokens.font.display, "Plus Jakarta Sans"),
      body: extractPrimaryFontName(params.tokens.font.body, "Inter"),
      mono: extractPrimaryFontName(params.tokens.font.mono, "JetBrains Mono"),
    },
    hasSharedCss: Boolean(params.sharedCss?.trim()),
    enabledPlugins: params.enabledPlugins ?? [],
    effectLevel,
    backgroundPattern: activePattern.id,
    backgroundPatternTone: defaultPatternTone,
    backgroundPatternCombo: params.backgroundPatternCombo ?? [],
    exportedAt: new Date().toISOString(),
    pages: resolvedPages.map(({ page: p, safeKey, pagePat }) => ({
      key: p.key,
      title: p.title,
      route: p.route,
      platform: resolveDesignPagePlatform(p.platform, params.platform),
      status: p.status,
      version: p.version,
      backgroundPattern: pagePat.pattern.id,
      backgroundPatternTone: pagePat.tone,
      file: `pages/${safeKey}.html`,
      sandboxFile:
        typeof p.sandboxCode === "string" && p.sandboxCode.trim().length > 0
          ? `sandbox/${safeKey}.tsx`
          : null,
    })),
  };

  const referencePlatform = params.platform === "mobile" ? "mobile" : "web";
  const styleReferenceHtml = isCustomStyle
    ? renderCustomStyleReferenceHtml({
        tokens: params.tokens,
        platform: referencePlatform,
        userBrief: params.userBrief,
        sharedCss: params.sharedCss,
        language: params.language,
      })
    : renderStyleShowcaseDocument({
        slug: styleDef.slug,
        tokens: params.tokens,
        platform: referencePlatform,
        effectLevel,
        radiusPreset: params.radiusPreset,
        language: params.language,
        interactive: false,
        backgroundPattern: activePattern.id,
        backgroundPatternTone: defaultPatternTone,
        hasCustomPalette,
        hasPrimaryOverride: params.hasPrimaryOverride,
      }).html;

  const mediaRecords = params.mediaAssets ?? [];
  const mediaDataUriMap = buildMediaAssetDataUriMap(mediaRecords, {
    includeModels: false,
  });
  const mediaRelativeUrlMap: Record<string, string> = {};
  for (const asset of mediaRecords) {
    mediaRelativeUrlMap[asset.slug] = `../assets/${asset.slug}.${mimeTypeToExtension(asset.mimeType)}`;
  }

  const renderedStandalonePages = resolvedPages.map(({ page, safeKey, pagePat }) => {
    const sanitizedHtml =
      page.html && page.html.trim().length > 0
        ? page.html
        : buildPlannedFallbackHtml(page.title, page.purpose);
    const pagePlatform = resolveDesignPagePlatform(page.platform, params.platform);
    const standalone = renderStandalonePageHtml({
      sanitizedHtml,
      tokens: params.tokens,
      platform: pagePlatform,
      uiStyle: uiStyleSelection,
      effectLevel,
      radiusPreset: params.radiusPreset,
      backgroundPattern: pagePat.pattern.id,
      backgroundPatternTone: pagePat.tone,
      hasCustomPalette,
      hasPrimaryOverride: params.hasPrimaryOverride,
      sharedCss: params.sharedCss,
      language: params.language,
    });
    const standaloneRelative =
      mediaRecords.length > 0
        ? renderStandalonePageHtml({
            sanitizedHtml,
            tokens: params.tokens,
            platform: pagePlatform,
            uiStyle: uiStyleSelection,
            effectLevel,
            radiusPreset: params.radiusPreset,
            backgroundPattern: pagePat.pattern.id,
            backgroundPatternTone: pagePat.tone,
            hasCustomPalette,
            hasPrimaryOverride: params.hasPrimaryOverride,
            sharedCss: params.sharedCss,
            mediaAssets: mediaRelativeUrlMap,
            allowSelfImages: true,
            language: params.language,
          })
        : standalone;
    return {
      key: page.key,
      title: page.title,
      route: page.route,
      platform: pagePlatform,
      file: `pages/${safeKey}.html`,
      sandboxFile:
        typeof page.sandboxCode === "string" && page.sandboxCode.trim().length > 0
          ? `sandbox/${safeKey}.tsx`
          : null,
      sandboxCode: page.sandboxCode ?? null,
      standaloneHtml: standalone,
      standaloneRelativeHtml: standaloneRelative,
    };
  });

  const figmaTokensDoc = buildFigmaVariablesJson({
    projectTitle: params.projectTitle,
    platform: params.platform,
    uiStyle: uiStyleSelection,
    tokens: params.tokens,
    customPalette: params.customPalette,
    exportedAt: manifest.exportedAt,
  });

  const prototypeViewerHtml = buildClientPrototypeViewerHtml({
    projectTitle: params.projectTitle,
    platform: params.platform,
    uiStyleName: manifest.uiStyleName,
    pages: renderedStandalonePages,
    mediaAssetMap: mediaRecords.length > 0 ? mediaDataUriMap : undefined,
    motionRuntimeCode: params.motionRuntimeCode,
    pluginRuntimeCode: params.pluginRuntimeCode,
    language: params.language,
  });

  const files: Record<string, Uint8Array> = {
    "DESIGN.md": strToU8(designMd),
    "manifest.json": strToU8(
      JSON.stringify(
        {
          ...manifest,
          mediaAssets: mediaRecords.map((asset) => ({
            slug: asset.slug,
            uri: `vk-asset://${asset.slug}`,
            file: `assets/${asset.slug}.${mimeTypeToExtension(asset.mimeType)}`,
            mimeType: asset.mimeType,
            kind: isDesignMediaModelMimeType(asset.mimeType) ? "model" : "image",
            width: asset.width,
            height: asset.height,
            altText: asset.altText,
          })),
        },
        null,
        2,
      ),
    ),
    "style-reference.html": strToU8(
      resolveVkAssetUrisInHtml(styleReferenceHtml, mediaDataUriMap),
    ),
    "tokens/figma-variables.json": strToU8(JSON.stringify(figmaTokensDoc, null, 2)),
    "index.html": strToU8(prototypeViewerHtml),
  };

  for (const asset of mediaRecords) {
    files[`assets/${asset.slug}.${mimeTypeToExtension(asset.mimeType)}`] = Uint8Array.from(
      Buffer.from(asset.dataBase64, "base64"),
    );
  }

  for (const pageEntry of renderedStandalonePages) {
    files[pageEntry.file] = strToU8(pageEntry.standaloneRelativeHtml);
    if (pageEntry.sandboxFile && pageEntry.sandboxCode) {
      files[pageEntry.sandboxFile] = strToU8(pageEntry.sandboxCode);
    }
  }

  let totalUncompressedBytes = 0;
  for (const chunk of Object.values(files)) {
    totalUncompressedBytes += chunk.byteLength;
    if (totalUncompressedBytes > MAX_EXPORT_ZIP_UNCOMPRESSED_BYTES) {
      throw new ExportZipTooLargeError(
        `Ukuran bundel ekspor melebihi batas maksimal ${Math.round(MAX_EXPORT_ZIP_UNCOMPRESSED_BYTES / (1024 * 1024))} MB.`,
      );
    }
  }

  return files;
}

export function buildDesignExportZip(params: BuildDesignExportZipParams): Uint8Array {
  return zipSync(buildDesignExportZipFiles(params));
}

export async function buildDesignExportZipAsync(
  params: BuildDesignExportZipParams,
): Promise<Uint8Array> {
  const files = buildDesignExportZipFiles(params);
  return new Promise((resolve, reject) => {
    zip(files, (err, data) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(data);
    });
  });
}
