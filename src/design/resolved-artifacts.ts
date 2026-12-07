import type { DesignReferenceRecord } from "@/core/design-references";
import { generateDesignMd } from "@/design/design-md";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleDefinition,
  type DesignUiStylePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPagePlatform,
  DesignPlatform,
  DesignTokensOverride,
} from "@/lib/schemas/design";

export interface ResolvedDesignArtifacts {
  isCustomStyle: boolean;
  uiStyleSelection: DesignUiStyleSelection;
  styleDef: DesignUiStyleDefinition;
  activePattern: DesignUiStylePattern;
  defaultPatternTone: DesignBackgroundPatternTone;
  effectLevel: DesignEffectLevel;
  tokens: DesignTokens;
  cssVariables: string;
  designMd: string;
}

export function buildResolvedDesignArtifacts(params: {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed | null | undefined;
  uiStyle?: DesignUiStyleSelection | string | null;
  tokensOverride?: DesignTokensOverride | null;
  featureNames?: readonly string[];
  pages: ReadonlyArray<{
    key: string;
    title: string;
    route: string;
    purpose: string;
    platform?: DesignPagePlatform | null;
    status: string;
    version: number;
  }>;
  userBrief?: string | null;
  references?: ReadonlyArray<
    Pick<DesignReferenceRecord, "filename" | "kind" | "mimeType" | "sizeBytes">
  >;
  designNotes?: string | null;
}): ResolvedDesignArtifacts {
  const isCustomStyle = isCustomDesignUiStyle(params.uiStyle);
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const uiStyleSelection: DesignUiStyleSelection = isCustomStyle
    ? "custom"
    : styleDef.slug;
  const activePattern = resolveDesignUiStylePattern(
    styleDef.slug,
    isCustomStyle ? "none" : params.tokensOverride?.backgroundPattern,
  );
  const defaultPatternTone: DesignBackgroundPatternTone =
    !isCustomStyle && params.tokensOverride?.backgroundPatternTone === "colored"
      ? "colored"
      : "neutral";
  const effectLevel = resolveEffectiveEffectLevel({
    explicitLevel: params.tokensOverride?.effectLevel,
    featureNames: params.featureNames,
  });
  const tokens = resolveDesignTokens(
    params.foundation,
    params.tokensOverride,
    uiStyleSelection,
  );
  const cssVariables = renderCssVariables(
    tokens,
    params.platform,
    uiStyleSelection,
    effectLevel,
    params.tokensOverride?.radiusPreset,
  );
  const designMd = generateDesignMd({
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation ?? null,
    customPalette: params.tokensOverride?.customPalette ?? null,
    uiStyle: uiStyleSelection,
    backgroundPattern: activePattern.id,
    backgroundPatternTone: defaultPatternTone,
    backgroundPatternCombo: isCustomStyle
      ? undefined
      : params.tokensOverride?.backgroundPatternCombo,
    pageBackgroundPatterns: isCustomStyle
      ? undefined
      : params.tokensOverride?.pageBackgroundPatterns,
    pageSurfaceModes: params.tokensOverride?.pageSurfaceModes,
    designRead: params.tokensOverride?.designRead ?? null,
    effectLevel,
    radiusPreset: params.tokensOverride?.radiusPreset,
    sharedCss: params.tokensOverride?.sharedCss ?? null,
    enabledPlugins: params.tokensOverride?.enabledPlugins ?? null,
    sandboxMode: params.tokensOverride?.sandboxMode ?? null,
    sandboxDependencies: params.tokensOverride?.sandboxDependencies ?? null,
    tokens,
    pages: params.pages,
    userBrief: params.userBrief,
    references: params.references,
    designNotes: params.designNotes,
  });

  return {
    isCustomStyle,
    uiStyleSelection,
    styleDef,
    activePattern,
    defaultPatternTone,
    effectLevel,
    tokens,
    cssVariables,
    designMd,
  };
}

