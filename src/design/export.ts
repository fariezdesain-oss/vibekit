import { strToU8, zipSync } from "fflate";
import type { DesignReferenceRecord } from "@/core/design-references";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import { buildResolvedDesignArtifacts } from "@/design/resolved-artifacts";
import {
  resolveEffectivePagePattern,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

export interface ExportDesignPageInput {
  key: string;
  title: string;
  route: string;
  purpose: string;
  status: string;
  version: number;
  html: string | null;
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
  uiStyle?: DesignUiStyleSlug | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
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
    language: params.language,
    includeInspector: false,
  }).html;
}

export function buildDesignExportZip(params: {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed | null | undefined;
  uiStyle?: DesignUiStyleSlug | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  featureNames?: readonly string[];
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  backgroundPatternCombo?: readonly DesignPagePatternEntry[] | null;
  pageBackgroundPatterns?: Readonly<Record<string, DesignPagePatternEntry>> | null;
  hasPrimaryOverride?: boolean;
  tokens: DesignTokens;
  pages: readonly ExportDesignPageInput[];
  userBrief?: string | null;
  references?: ReadonlyArray<
    Pick<DesignReferenceRecord, "filename" | "kind" | "mimeType" | "sizeBytes">
  >;
  designNotes?: string | null;
  language?: string;
}): Uint8Array {
  const tokensOverride = {
    ...(params.tokens.mode ? { colorMode: params.tokens.mode } : {}),
    ...(params.hasPrimaryOverride ? { primary: params.tokens.color.primary } : {}),
    ...(params.effectLevel ? { effectLevel: params.effectLevel } : {}),
    ...(params.radiusPreset ? { radiusPreset: params.radiusPreset } : {}),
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

  const { styleDef, activePattern, defaultPatternTone, effectLevel, designMd } =
    artifacts;
  const hasCustomPalette = Boolean(params.foundation);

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
      uiStyle: styleDef.slug,
      tokensOverride,
      pageKey: p.key,
    });
    return { page: p, safeKey: uniqueKey, pagePat };
  });

  const manifest = {
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation?.slug ?? null,
    uiStyle: styleDef.slug,
    uiStyleName: styleDef.name,
    effectLevel,
    backgroundPattern: activePattern.id,
    backgroundPatternTone: defaultPatternTone,
    backgroundPatternCombo: params.backgroundPatternCombo ?? [],
    exportedAt: new Date().toISOString(),
    pages: resolvedPages.map(({ page: p, safeKey, pagePat }) => ({
      key: p.key,
      title: p.title,
      route: p.route,
      status: p.status,
      version: p.version,
      backgroundPattern: pagePat.pattern.id,
      backgroundPatternTone: pagePat.tone,
      file: `pages/${safeKey}.html`,
    })),
  };

  const styleReferenceDoc = renderStyleShowcaseDocument({
    slug: styleDef.slug,
    tokens: params.tokens,
    platform: params.platform,
    effectLevel,
    radiusPreset: params.radiusPreset,
    language: params.language,
    interactive: false,
    backgroundPattern: activePattern.id,
    backgroundPatternTone: defaultPatternTone,
    hasCustomPalette,
    hasPrimaryOverride: params.hasPrimaryOverride,
  });

  const files: Record<string, Uint8Array> = {
    "DESIGN.md": strToU8(designMd),
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
    "style-reference.html": strToU8(styleReferenceDoc.html),
  };

  for (const { page, safeKey, pagePat } of resolvedPages) {
    const sanitizedHtml =
      page.html && page.html.trim().length > 0
        ? page.html
        : buildPlannedFallbackHtml(page.title, page.purpose);
    const standalone = renderStandalonePageHtml({
      sanitizedHtml,
      tokens: params.tokens,
      platform: params.platform,
      uiStyle: styleDef.slug,
      effectLevel,
      radiusPreset: params.radiusPreset,
      backgroundPattern: pagePat.pattern.id,
      backgroundPatternTone: pagePat.tone,
      hasCustomPalette,
      hasPrimaryOverride: params.hasPrimaryOverride,
      language: params.language,
    });
    files[`pages/${safeKey}.html`] = strToU8(standalone);
  }

  return zipSync(files);
}
