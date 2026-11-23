import {
  adaptColorForDarkSurface,
  contrastRatio,
  isValidHexColor,
  mixHex,
  pickReadableContrast,
  relativeLuminance,
} from "@/design/contrast";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import type {
  DesignEffectLevel,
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

export interface ChartPalette {
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
}

function findMatchingMix(
  seedHex: string,
  targets: readonly string[],
  predicate: (candidate: string) => boolean,
): string | null {
  if (predicate(seedHex)) return seedHex;

  for (let step = 2; step <= 100; step += 2) {
    const t = step / 100;
    for (const target of targets) {
      const candidate = mixHex(seedHex, target, t);
      if (predicate(candidate)) {
        return candidate;
      }
    }
  }
  return null;
}

/**
 * Derives 4 chart series colors from foundation/style tokens so every series
 * maintains >= 3.0 contrast against surface and adjacent series.
 */
export function resolveChartPalette(tokens: DesignTokens): ChartPalette {
  const surface = isValidHexColor(tokens.color.surface)
    ? tokens.color.surface.trim().toUpperCase()
    : tokens.mode === "dark"
      ? "#141B2D"
      : "#FFFFFF";
  const isDarkSurface = relativeLuminance(surface) < 0.18;
  const fallbackExtreme = isDarkSurface ? "#FFFFFF" : "#0B0F19";
  const textHex = isValidHexColor(tokens.color.text)
    ? tokens.color.text.trim().toUpperCase()
    : fallbackExtreme;
  const extremeAnchor =
    contrastRatio(textHex, surface) >= 10 ? textHex : fallbackExtreme;

  const primary = isValidHexColor(tokens.color.primary)
    ? tokens.color.primary.trim().toUpperCase()
    : isDarkSurface
      ? "#60A5FA"
      : "#2563EB";
  const accentRaw = isValidHexColor(tokens.color.accent)
    ? tokens.color.accent.trim().toUpperCase()
    : primary;
  const accent =
    accentRaw === primary
      ? mixHex(primary, extremeAnchor, 0.25)
      : accentRaw;
  const muted = isValidHexColor(tokens.color.muted)
    ? tokens.color.muted.trim().toUpperCase()
    : mixHex(textHex, surface, 0.45);

  const MIN_CONTRAST = 3.05;
  const pickMid = (seed: string, against?: string): string => {
    const ok = (c: string, minExtreme: number) =>
      contrastRatio(c, surface) >= MIN_CONTRAST &&
      contrastRatio(c, extremeAnchor) >= minExtreme &&
      (!against || contrastRatio(c, against) >= MIN_CONTRAST);

    return (
      findMatchingMix(seed, [extremeAnchor, surface], (c) => ok(c, 3.85)) ??
      findMatchingMix(seed, [extremeAnchor, surface], (c) => ok(c, 3.2)) ??
      findMatchingMix(muted, [extremeAnchor, surface], (c) => ok(c, 3.2)) ??
      mixHex(surface, extremeAnchor, 0.45)
    );
  };

  const pickExtreme = (seed: string, against: string): string => {
    const ok = (c: string) =>
      contrastRatio(c, surface) >= MIN_CONTRAST &&
      contrastRatio(c, against) >= MIN_CONTRAST &&
      contrastRatio(c, extremeAnchor) <= 1.25;

    return (
      findMatchingMix(seed, [extremeAnchor], ok) ??
      findMatchingMix(
        seed,
        [extremeAnchor],
        (c) =>
          contrastRatio(c, surface) >= MIN_CONTRAST &&
          contrastRatio(c, against) >= MIN_CONTRAST,
      ) ??
      extremeAnchor
    );
  };

  const primaryIsExtreme =
    contrastRatio(primary, surface) >= 8.0 &&
    contrastRatio(primary, extremeAnchor) <= 1.35;

  if (primaryIsExtreme) {
    const chart1 = primary;
    const chart2 = pickMid(accent, chart1);
    const chart3 = pickExtreme(mixHex(primary, muted, 0.3), chart2);
    const chart4 = pickMid(muted, chart3);
    return { chart1, chart2, chart3, chart4 };
  }

  const chart1 = pickMid(primary);
  const chart2 = pickExtreme(accent, chart1);
  const chart3 = pickMid(accent, chart2);
  const chart4 = pickExtreme(mixHex(primary, textHex, 0.7), chart3);
  return { chart1, chart2, chart3, chart4 };
}

export function renderCssVariables(
  tokens: DesignTokens,
  platform: DesignPlatform,
  uiStyleSlug?: DesignUiStyleSlug | string | null,
  effectLevel?: DesignEffectLevel | null,
): string {
  const styleDef = resolveDesignUiStyleBySlug(uiStyleSlug);
  const mod = styleDef.modifiers;
  const kit = resolveStyleKit(styleDef.slug);
  const dna = kit.dna;
  const isCalm = effectLevel === "calm";
  const chartPalette = resolveChartPalette(tokens);
  const fxHighlight =
    tokens.mode === "dark"
      ? "color-mix(in srgb, var(--vk-color-text) 14%, transparent)"
      : "color-mix(in srgb, #FFFFFF 76%, var(--vk-color-surface))";
  const fxShadow =
    tokens.mode === "dark"
      ? "color-mix(in srgb, #000000 48%, transparent)"
      : "color-mix(in srgb, var(--vk-color-text) 14%, transparent)";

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
    `  --vk-btn-shadow-hover: ${isCalm ? mod.btnShadow : mod.btnShadowHover};`,
    `  --vk-btn-hover-transform: ${isCalm ? "none" : mod.btnHoverTransform};`,
    `  --vk-btn-active-transform: ${mod.btnActiveTransform};`,
    `  --vk-card-border: ${mod.cardBorder};`,
    `  --vk-card-shadow: ${mod.cardShadow};`,
    `  --vk-dur-instant: ${kit.motion.instantMs}ms;`,
    `  --vk-dur-fast: ${kit.motion.fastMs}ms;`,
    `  --vk-dur-base: ${kit.motion.baseMs}ms;`,
    `  --vk-dur-slow: ${kit.motion.slowMs}ms;`,
    `  --vk-ease: ${kit.motion.ease};`,
    `  --vk-fx-highlight: ${fxHighlight};`,
    `  --vk-fx-shadow: ${fxShadow};`,
    `  --vk-chart-1: ${chartPalette.chart1};`,
    `  --vk-chart-2: ${chartPalette.chart2};`,
    `  --vk-chart-3: ${chartPalette.chart3};`,
    `  --vk-chart-4: ${chartPalette.chart4};`,
    `  --vk-icon-stroke: ${dna.icon.strokeWidth}px;`,
    `  --vk-dna-radius-control: ${dna.shape.control};`,
    `  --vk-dna-radius-card: ${dna.shape.card};`,
    `  --vk-dna-radius-chip: ${dna.shape.chip};`,
    `  --vk-dna-radius-modal: ${dna.shape.modal};`,
    `  --vk-dna-radius-badge: ${dna.shape.badge};`,
    `  --vk-dna-edge-width: ${dna.edge.width};`,
    `  --vk-dna-edge-style: ${dna.edge.style};`,
    `  --vk-dna-edge-color: ${dna.edge.color};`,
    `  --vk-dna-divider: ${dna.edge.divider};`,
    `  --vk-dna-shadow-rest: ${dna.depth.rest};`,
    `  --vk-dna-shadow-hover: ${isCalm ? dna.depth.rest : dna.depth.hover};`,
    `  --vk-dna-shadow-press: ${dna.depth.press};`,
    `  --vk-dna-shadow-modal: ${dna.depth.modal};`,
    `  --vk-dna-shadow-inset: ${dna.depth.inset};`,
    `  --vk-dna-card-bg: ${dna.surface.cardBg};`,
    `  --vk-dna-panel-bg: ${dna.surface.panelBg};`,
    `  --vk-dna-modal-bg: ${dna.surface.modalBg};`,
    `  --vk-dna-backdrop-bg: ${dna.surface.backdropBg};`,
    `  --vk-dna-heading-weight: ${dna.typography.headingWeight};`,
    `  --vk-dna-heading-tracking: ${dna.typography.headingTracking};`,
    `  --vk-dna-label-case: ${dna.typography.labelCase};`,
    `  --vk-dna-label-tracking: ${dna.typography.labelTracking};`,
    `  --vk-dna-body-leading: ${dna.typography.bodyLeading};`,
    `  --vk-dna-value-font: ${dna.typography.valueFont};`,
    `  --vk-dna-pad-y: ${dna.density.controlPadY};`,
    `  --vk-dna-pad-x: ${dna.density.controlPadX};`,
    `  --vk-dna-card-pad: ${dna.density.cardPad};`,
    `  --vk-dna-stack-gap: ${dna.density.stackGap};`,
    `  --vk-dna-section-gap: ${dna.density.sectionGap};`,
    `  --vk-dna-check-radius: ${dna.controls.checkRadius};`,
    `  --vk-dna-switch-radius: ${dna.controls.switchRadius};`,
    `  --vk-dna-switch-thumb-radius: ${dna.controls.switchThumbRadius};`,
    `  --vk-dna-dropdown-radius: ${dna.controls.dropdown.menuRadius};`,
    `  --vk-dna-dropdown-bg: ${dna.controls.dropdown.menuBg};`,
    `  --vk-dna-dropdown-border: ${dna.controls.dropdown.menuBorder};`,
    `  --vk-dna-dropdown-shadow: ${dna.controls.dropdown.menuShadow};`,
    `  --vk-dna-dropdown-opt-radius: ${dna.controls.dropdown.optionRadius};`,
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
