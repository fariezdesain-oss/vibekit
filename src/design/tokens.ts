import {
  adaptColorForDarkSurface,
  contrastRatio,
  pickReadableContrast,
} from "@/design/contrast";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import type {
  DesignPlatform,
  DesignRadiusPreset,
  DesignTokensOverride,
} from "@/lib/schemas/design";

const RADIUS_MULTIPLIER: Record<DesignRadiusPreset, number> = {
  sharp: 0.5,
  medium: 1,
  round: 1.5,
};

const SYSTEM_FONT_FAMILIES = new Set([
  "system-ui",
  "sans-serif",
  "serif",
  "monospace",
  "Georgia",
  "ui-monospace",
]);

const SINGLE_WEIGHT_FONTS = new Set([
  "DM Serif Display",
  "Hedvig Letters Serif",
  "Cal Sans",
]);

export function resolveDesignTokens(
  foundation: DesignFoundationSeed,
  override?: DesignTokensOverride | null,
  uiStyleSlug?: DesignUiStyleSlug | string | null,
): DesignTokens {
  const base = foundation.tokens;
  const styleDef = resolveDesignUiStyleBySlug(uiStyleSlug);
  const mod = styleDef.modifiers;

  let mode: "light" | "dark" = base.mode;
  let color = { ...base.color };

  if (mod.forceMode === "dark" && mode === "light") {
    mode = "dark";
    color = {
      ...color,
      bg: "#0B101D",
      surface: "#141B2D",
      surfaceAlt: "#1B243B",
      text: "#F1F5F9",
      muted: "#94A3B8",
      border: "#29354F",
      success: "#22C55E",
      warning: "#F59E0B",
      danger: "#F87171",
    };

    if (!override?.primary) {
      color.primary = adaptColorForDarkSurface({
        hex: color.primary,
        surfaceHex: color.surface,
        fallbackAccentHex: color.accent,
        minSurfaceRatio: 3.5,
        requireReadableText: true,
      });
    }
    color.accent = adaptColorForDarkSurface({
      hex: color.accent,
      surfaceHex: color.surface,
      minSurfaceRatio: 3.0,
      requireReadableText: false,
    });
  } else if (mode === "dark") {
    if (!override?.primary && contrastRatio(color.primary, color.surface) < 3.5) {
      color.primary = adaptColorForDarkSurface({
        hex: color.primary,
        surfaceHex: color.surface,
        fallbackAccentHex: color.accent,
        minSurfaceRatio: 3.5,
        requireReadableText: true,
      });
    }
    if (contrastRatio(color.accent, color.surface) < 3.0) {
      color.accent = adaptColorForDarkSurface({
        hex: color.accent,
        surfaceHex: color.surface,
        minSurfaceRatio: 3.0,
        requireReadableText: false,
      });
    }
  }

  if (override?.primary) {
    const contrast = pickReadableContrast(override.primary);
    if (contrast.ok) {
      color.primary = override.primary.trim();
      color.primaryContrast = contrast.contrastHex;
    }
  } else {
    const contrast = pickReadableContrast(color.primary);
    if (contrast.ok) {
      color.primaryContrast = contrast.contrastHex;
    }
  }

  if (mod.highContrast) {
    if (mode === "dark") {
      color.bg = "#04060A";
      color.surface = "#0D111A";
      color.surfaceAlt = "#151C28";
      color.text = "#FFFFFF";
      color.muted = "#D1D5DB";
      color.border = "#E2E8F0";
    } else {
      color.bg = "#FFFFFF";
      color.surface = "#FFFFFF";
      color.surfaceAlt = "#F3F4F6";
      color.text = "#000000";
      color.muted = "#1F2937";
      color.border = "#111827";
    }
  }

  if (mod.monochrome) {
    color.accent = color.primary;
  }

  const presetMult = override?.radiusPreset
    ? RADIUS_MULTIPLIER[override.radiusPreset]
    : 1;
  const styleMult = mod.radiusScale ?? 1;
  const combinedMult = presetMult * styleMult;

  const baseRadius = mod.radiusOverride ?? base.radius;
  const isZeroSharpStyle =
    mod.radiusOverride?.sm === 0 &&
    mod.radiusOverride?.md === 0 &&
    mod.radiusOverride?.lg === 0;

  const radius = isZeroSharpStyle
    ? { sm: 0, md: 0, lg: 0 }
    : {
        sm: Math.max(0, Math.round(baseRadius.sm * combinedMult)),
        md: Math.max(0, Math.round(baseRadius.md * combinedMult)),
        lg: Math.max(0, Math.round(baseRadius.lg * combinedMult)),
      };

  const font = {
    display: mod.displayFontOverride ?? base.font.display,
    body: mod.bodyFontOverride ?? base.font.body,
    mono: base.font.mono,
  };

  // Avoid self-referential cycle: when a UI style uses var(--vk-shadow-1) as its cardShadow,
  // keep --vk-shadow-1 anchored to the concrete foundation shadow token.
  const concreteCardShadow =
    mod.cardShadow && !mod.cardShadow.includes("var(--vk-shadow-")
      ? mod.cardShadow
      : undefined;
  const shadow = {
    s1: concreteCardShadow || base.shadow.s1,
    s2: base.shadow.s2,
  };

  return {
    ...base,
    mode,
    color,
    font,
    radius,
    shadow,
  };
}

export function renderCssVariables(
  tokens: DesignTokens,
  platform: DesignPlatform,
  uiStyleSlug?: DesignUiStyleSlug | string | null,
): string {
  const styleDef = resolveDesignUiStyleBySlug(uiStyleSlug);
  const mod = styleDef.modifiers;

  const lines = [
    `  --vk-color-bg: ${tokens.color.bg};`,
    `  --vk-color-surface: ${tokens.color.surface};`,
    `  --vk-color-surface-alt: ${tokens.color.surfaceAlt};`,
    `  --vk-color-text: ${tokens.color.text};`,
    `  --vk-color-muted: ${tokens.color.muted};`,
    `  --vk-color-border: ${tokens.color.border};`,
    `  --vk-color-primary: ${tokens.color.primary};`,
    `  --vk-color-primary-contrast: ${tokens.color.primaryContrast};`,
    `  --vk-color-accent: ${tokens.color.accent};`,
    `  --vk-color-success: ${tokens.color.success};`,
    `  --vk-color-warning: ${tokens.color.warning};`,
    `  --vk-color-danger: ${tokens.color.danger};`,
    `  --vk-font-display: ${tokens.font.display};`,
    `  --vk-font-body: ${tokens.font.body};`,
    `  --vk-font-mono: ${tokens.font.mono};`,
    `  --vk-radius-sm: ${tokens.radius.sm}px;`,
    `  --vk-radius-md: ${tokens.radius.md}px;`,
    `  --vk-radius-lg: ${tokens.radius.lg}px;`,
    ...tokens.space.map((px, idx) => `  --vk-space-${idx + 1}: ${px}px;`),
    `  --vk-shadow-1: ${tokens.shadow.s1};`,
    `  --vk-shadow-2: ${tokens.shadow.s2};`,
    `  --vk-text-xs: ${tokens.text.xs}px;`,
    `  --vk-text-sm: ${tokens.text.sm}px;`,
    `  --vk-text-md: ${tokens.text.md}px;`,
    `  --vk-text-lg: ${tokens.text.lg}px;`,
    `  --vk-text-xl: ${tokens.text.xl}px;`,
    `  --vk-text-2xl: ${tokens.text["2xl"]}px;`,
    `  --vk-text-3xl: ${tokens.text["3xl"]}px;`,
    `  --vk-btn-radius: ${mod.btnRadius};`,
    `  --vk-btn-border: ${mod.btnBorder};`,
    `  --vk-btn-shadow: ${mod.btnShadow};`,
    `  --vk-btn-shadow-hover: ${mod.btnShadowHover};`,
    `  --vk-btn-hover-transform: ${mod.btnHoverTransform};`,
    `  --vk-btn-active-transform: ${mod.btnActiveTransform};`,
    `  --vk-card-border: ${mod.cardBorder};`,
    `  --vk-card-shadow: ${mod.cardShadow};`,
  ];

  if (platform === "mobile") {
    lines.push("  --vk-safe-top: 47px;", "  --vk-safe-bottom: 34px;");
  }

  return `:root {\n${lines.join("\n")}\n}`;
}

function collectGoogleFontFamilies(
  tokensList: readonly DesignTokens[],
): string[] {
  const families = new Set<string>();
  const extractPrimaryFamily = (stack: string) => {
    const first = stack.split(",")[0]?.trim().replace(/^['"]|['"]$/g, "");
    if (first && !SYSTEM_FONT_FAMILIES.has(first)) {
      families.add(first);
    }
  };

  for (const tokens of tokensList) {
    extractPrimaryFamily(tokens.font.display);
    extractPrimaryFamily(tokens.font.body);
    extractPrimaryFamily(tokens.font.mono);
  }

  if (families.size === 0) {
    families.add("Inter");
  }

  return [...families];
}

function formatGoogleFontsHref(families: readonly string[]): string {
  const query = families
    .map((f) =>
      SINGLE_WEIGHT_FONTS.has(f)
        ? `family=${encodeURIComponent(f)}:wght@400`
        : `family=${encodeURIComponent(f)}:wght@400;500;600;700`,
    )
    .join("&");

  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

export function buildGoogleFontsHref(tokens: DesignTokens): string {
  return formatGoogleFontsHref(collectGoogleFontFamilies([tokens]));
}

export function buildCatalogGoogleFontsHref(
  foundations: ReadonlyArray<{ tokens: DesignTokens }>,
): string {
  return formatGoogleFontsHref(
    collectGoogleFontFamilies(foundations.map((f) => f.tokens)),
  );
}
