import type { DesignTokens } from "@/design/foundations/catalog";
import {
  renderBackgroundPatternCss,
  renderKitPaletteBridgeCss,
  renderKitRadiusBridgeCss,
} from "@/design/render";
import type {
  DesignUiStyleCategory,
  DesignUiStyleDefinition,
  DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderCssVariables } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

export type StyleNavigationKey = "ArrowUp" | "ArrowDown" | "Home" | "End";

export interface ShowcaseQuickJumpItem {
  id: string;
  label: string;
}

export const SHOWCASE_QUICK_JUMPS: readonly ShowcaseQuickJumpItem[] = [
  { id: "foundation", label: "A. Foundation" },
  { id: "interface", label: "B. Interface" },
  { id: "layout", label: "C. Card & Layout" },
  { id: "icons", label: "D. Icon & Patterns" },
  { id: "diagram", label: "E. Diagram" },
  { id: "motion", label: "F. Motion & Effects" },
] as const;

export function moveStyleSelection(
  order: readonly DesignUiStyleSlug[],
  current: DesignUiStyleSlug,
  key: StyleNavigationKey,
): DesignUiStyleSlug {
  if (order.length === 0) return current;
  if (key === "Home") return order[0]!;
  if (key === "End") return order[order.length - 1]!;

  const index = order.indexOf(current);
  if (index === -1) return order[0]!;

  if (key === "ArrowUp") {
    return order[(index - 1 + order.length) % order.length]!;
  }
  return order[(index + 1) % order.length]!;
}

export function resolveUncontrolledPatternId(
  controlledPattern: string | null | undefined,
  onChangePattern: unknown,
  localOverride: string | null,
): string {
  if (onChangePattern) {
    return controlledPattern ?? "none";
  }
  return localOverride ?? controlledPattern ?? "none";
}

export function resolveUncontrolledPatternTone(
  controlledTone: DesignBackgroundPatternTone | null | undefined,
  onChangeTone: unknown,
  localOverride: DesignBackgroundPatternTone | null,
): DesignBackgroundPatternTone {
  const normalizedControlled: DesignBackgroundPatternTone =
    controlledTone === "colored" ? "colored" : "neutral";
  if (onChangeTone) {
    return normalizedControlled;
  }
  return localOverride ?? normalizedControlled;
}

export function resolveShouldResetFrameOnFullscreenStyle(
  currentSlug: DesignUiStyleSlug,
  nextSlug: DesignUiStyleSlug,
): boolean {
  return currentSlug !== nextSlug;
}

export interface StylePreviewClasses {
  prefix: "nb" | "cl" | "gl" | "mx" | "nm";
  cardClass: string;
  badgeClass: string;
  primaryBtnClass: string;
  secondaryBtnClass: string;
}

export function resolveStylePreviewClasses(
  slug: DesignUiStyleSlug | string | null | undefined,
): StylePreviewClasses {
  const kit = resolveStyleKit(slug);
  const p = kit.prefix;
  const secondaryVariant =
    p === "gl" || p === "nm" ? "" : `${p}-btn--white `;
  return {
    prefix: p,
    cardClass: `${p}-card vk-card`,
    badgeClass: `${p}-badge ${p}-badge--pill`,
    primaryBtnClass: `${p}-btn ${p}-btn--primary ${p}-btn--sm vk-btn vk-btn--primary vk-btn--sm`,
    secondaryBtnClass: `${p}-btn ${secondaryVariant}${p}-btn--sm vk-btn vk-btn--secondary vk-btn--sm`,
  };
}

export function buildStageDocKey(p: {
  slug: DesignUiStyleSlug;
  platform: DesignPlatform;
  hasMotionRuntime: boolean;
  effectLevel?: DesignEffectLevel | null;
  revision: number;
}): string {
  const effectSuffix =
    p.effectLevel && p.effectLevel !== "balanced" ? `:${p.effectLevel}` : "";
  return `${p.slug}:${p.platform}:${p.hasMotionRuntime ? "m1" : "m0"}${effectSuffix}:${p.revision}`;
}

export function buildStageDoc(p: {
  slug: DesignUiStyleSlug;
  tokens: DesignTokens;
  platform: DesignPlatform;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  motionRuntimeCode?: string | null;
  nonce?: string;
}): string {
  return renderStyleShowcaseDocument({
    slug: p.slug,
    tokens: p.tokens,
    platform: p.platform,
    effectLevel: p.effectLevel,
    radiusPreset: p.radiusPreset,
    backgroundPattern: p.backgroundPattern,
    backgroundPatternTone: p.backgroundPatternTone,
    hasCustomPalette: p.hasCustomPalette,
    hasPrimaryOverride: p.hasPrimaryOverride,
    interactive: true,
    motionRuntimeCode: p.motionRuntimeCode,
    nonce: p.nonce,
  }).html;
}

export function buildTokenPatchMessage(
  tokens: DesignTokens,
  platform: DesignPlatform,
  slug: DesignUiStyleSlug,
  options?: {
    effectLevel?: DesignEffectLevel | null;
    radiusPreset?: DesignRadiusPreset | null;
    hasCustomPalette?: boolean;
    hasPrimaryOverride?: boolean;
  },
): {
  type: "vk-set-vars";
  css: string;
  bridgeCss: string;
  mode: "light" | "dark";
} {
  return {
    type: "vk-set-vars",
    css: renderCssVariables(
      tokens,
      platform,
      slug,
      options?.effectLevel,
      options?.radiusPreset,
    ),
    bridgeCss: [
      renderKitPaletteBridgeCss({
        uiStyle: slug,
        tokens,
        hasCustomPalette: Boolean(options?.hasCustomPalette),
        hasPrimaryOverride: Boolean(options?.hasPrimaryOverride),
      }),
      renderKitRadiusBridgeCss({
        uiStyle: slug,
        tokens,
        radiusPreset: options?.radiusPreset,
      }),
    ]
      .filter(Boolean)
      .join("\n"),
    mode: tokens.mode,
  };
}

export function buildPatternPatchMessage(
  slug: DesignUiStyleSlug,
  patternId: string | null | undefined,
  tone: DesignBackgroundPatternTone = "neutral",
): {
  type: "vk-set-pattern";
  pattern: string;
  tone: DesignBackgroundPatternTone;
  css: string;
} {
  const normalized = patternId?.trim().toLowerCase() || "none";
  const resolvedTone: DesignBackgroundPatternTone =
    tone === "colored" ? "colored" : "neutral";
  return {
    type: "vk-set-pattern",
    pattern: normalized,
    tone: resolvedTone,
    css: renderBackgroundPatternCss({
      uiStyle: slug,
      patternId: normalized,
      tone: resolvedTone,
    }),
  };
}

export function filterDesignUiStyles(
  styles: readonly DesignUiStyleDefinition[],
  query: string,
  categoryFilter: "all" | DesignUiStyleCategory,
): DesignUiStyleDefinition[] {
  const normalizedQuery = query.trim().toLowerCase();
  return styles.filter((style) => {
    if (categoryFilter !== "all" && style.category !== categoryFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      style.name.toLowerCase().includes(normalizedQuery) ||
      style.slug.toLowerCase().includes(normalizedQuery) ||
      style.summary.toLowerCase().includes(normalizedQuery) ||
      style.category.toLowerCase().includes(normalizedQuery) ||
      style.fontDisplayName.toLowerCase().includes(normalizedQuery) ||
      String(style.number) === normalizedQuery
    );
  });
}
