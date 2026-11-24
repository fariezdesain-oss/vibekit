import type { DesignReferenceRecord } from "@/core/design-references";
import { generateDesignMd } from "@/design/design-md";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleDefinition,
  type DesignUiStylePattern,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { resolveEffectiveEffectLevel } from "@/design/styles/kit/contract";
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPlatform,
  DesignTokensOverride,
} from "@/lib/schemas/design";

export interface ResolvedDesignArtifacts {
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
  uiStyle?: DesignUiStyleSlug | string | null;
  tokensOverride?: DesignTokensOverride | null;
  featureNames?: readonly string[];
  pages: ReadonlyArray<{
    key: string;
    title: string;
    route: string;
    purpose: string;
    status: string;
    version: number;
  }>;
  userBrief?: string | null;
  references?: ReadonlyArray<
    Pick<DesignReferenceRecord, "filename" | "kind" | "mimeType" | "sizeBytes">
  >;
  designNotes?: string | null;
}): ResolvedDesignArtifacts {
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const activePattern = resolveDesignUiStylePattern(
    styleDef.slug,
    params.tokensOverride?.backgroundPattern,
  );
  const defaultPatternTone: DesignBackgroundPatternTone =
    params.tokensOverride?.backgroundPatternTone === "colored"
      ? "colored"
      : "neutral";
  const effectLevel = resolveEffectiveEffectLevel({
    explicitLevel: params.tokensOverride?.effectLevel,
    featureNames: params.featureNames,
  });
  const tokens = resolveDesignTokens(
    params.foundation,
    params.tokensOverride,
    styleDef.slug,
  );
  const cssVariables = renderCssVariables(
    tokens,
    params.platform,
    styleDef.slug,
    effectLevel,
    params.tokensOverride?.radiusPreset,
  );
  const designMd = generateDesignMd({
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation ?? null,
    uiStyle: styleDef.slug,
    backgroundPattern: activePattern.id,
    backgroundPatternTone: defaultPatternTone,
    backgroundPatternCombo: params.tokensOverride?.backgroundPatternCombo,
    pageBackgroundPatterns: params.tokensOverride?.pageBackgroundPatterns,
    effectLevel,
    radiusPreset: params.tokensOverride?.radiusPreset,
    tokens,
    pages: params.pages,
    userBrief: params.userBrief,
    references: params.references,
    designNotes: params.designNotes,
  });

  return {
    styleDef,
    activePattern,
    defaultPatternTone,
    effectLevel,
    tokens,
    cssVariables,
    designMd,
  };
}

