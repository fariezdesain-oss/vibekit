import {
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
  CUSTOM_STYLE_NATIVE_DARK_TOKENS,
  CUSTOM_STYLE_NATIVE_LIGHT_TOKENS,
  DESIGN_UI_STYLES,
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSelection,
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
  "ui-rounded",
  "Arial Black",
  "-apple-system",
  "BlinkMacSystemFont",
  "Segoe UI",
  "SF Pro Display",
  "SF Pro Text",
  "SF Pro Rounded",
  "Baloo 2",
  "Archivo Black",
  "Quicksand",
  "Menlo",
  "Consolas",
]);

const FONT_WEIGHT_SPEC = new Map<string, string>([
  ["Archivo Black", "400"],
  ["DM Serif Display", "400"],
  ["Hedvig Letters Serif", "400"],
  ["Cal Sans", "400"],
  ["Bungee", "400"],
  ["Space Grotesk", "500;700"],
  ["Space Mono", "400;700"],
  ["Fredoka", "400;500;600;700"],
  ["DM Mono", "400;500"],
  ["DM Sans", "400;500;600;700;800"],
  ["Work Sans", "400;600"],
  ["Plus Jakarta Sans", "600;700;800"],
  ["Inter", "400;500;600;700;800"],
  ["JetBrains Mono", "400;500"],
  ["Manrope", "400;500;600;700;800"],
  ["Nunito", "400;600;700;800"],
  ["Nunito Sans", "400;600;700"],
  ["IBM Plex Mono", "400;500;600"],
]);

const DARK_NATIVE_TOKENS_BY_STYLE: Record<DesignUiStyleSlug, DesignTokens["color"]> = {
  "neo-brutalism": {
    bg: "#1B1B1F",
    surface: "#2A2A30",
    surfaceAlt: "#35353D",
    text: "#FBF9F3",
    muted: "#C7C4BC",
    border: "#FBF9F3",
    primary: "#FFD93D",
    primaryContrast: "#161616",
    accent: "#6FA8FF",
    success: "#5EE0A0",
    warning: "#FFD93D",
    danger: "#FF7A6B",
  },
  claymorphism: {
    bg: "#25223F",
    surface: "#332F58",
    surfaceAlt: "#2A2748",
    text: "#F1EEFF",
    muted: "#B3AEDB",
    border: "#46417A",
    primary: "#A99BFF",
    primaryContrast: "#1F1A48",
    accent: "#8EC5FF",
    success: "#7FE3B5",
    warning: "#FFD97A",
    danger: "#FF8F8F",
  },
  glassmorphism: {
    bg: "#0E0F2E",
    surface: "#1D1A48",
    surfaceAlt: "#2A275C",
    text: "#EEF1FF",
    muted: "#B7BEDC",
    border: "#474A82",
    primary: "#435FE8",
    primaryContrast: "#FFFFFF",
    accent: "#5AD3F0",
    success: "#4FD9AE",
    warning: "#F5C25B",
    danger: "#FF8277",
  },
  "liquid-glass": {
    bg: "#0C1525",
    surface: "#18283F",
    surfaceAlt: "#263A55",
    text: "#E9F3FF",
    muted: "#A9C0DC",
    border: "#385275",
    primary: "#2F6EC4",
    primaryContrast: "#FFFFFF",
    accent: "#5AA8EE",
    success: "#4FD9AE",
    warning: "#F5C25B",
    danger: "#FF8277",
  },
  maximalism: {
    bg: "#21113D",
    surface: "#39245B",
    surfaceAlt: "#4B3173",
    text: "#FFF6E8",
    muted: "#D7C9E8",
    border: "#FFF6E8",
    primary: "#FFE14D",
    primaryContrast: "#21113D",
    accent: "#36D6E7",
    success: "#A7E635",
    warning: "#FF9D36",
    danger: "#FF654F",
  },
  neumorphism: {
    bg: "#292D35",
    surface: "#313640",
    surfaceAlt: "#242830",
    text: "#E6EAF2",
    muted: "#A5AFC0",
    border: "#434A57",
    primary: "#4963EB",
    primaryContrast: "#FFFFFF",
    accent: "#FF7FAE",
    success: "#4FD1A1",
    warning: "#F2BE55",
    danger: "#FF7A6B",
  },
};

function adaptPaletteColorsToMode(
  paletteColors: DesignTokens["color"],
  baseModeColors: DesignTokens["color"],
  targetMode: "light" | "dark",
): DesignTokens["color"] {
  const tintFactor = targetMode === "dark" ? 0.08 : 0.05;
  const bg = mixHex(baseModeColors.bg, paletteColors.primary, tintFactor);
  const surface = mixHex(baseModeColors.surface, paletteColors.primary, tintFactor * 0.8);
  const surfaceAlt = mixHex(baseModeColors.surfaceAlt, paletteColors.accent, tintFactor);
  const text = baseModeColors.text;
  const muted = mixHex(text, surface, targetMode === "dark" ? 0.34 : 0.38);
  const border = baseModeColors.border;

  return {
    ...paletteColors,
    bg,
    surface,
    surfaceAlt,
    text,
    muted,
    border,
    success: baseModeColors.success,
    warning: baseModeColors.warning,
    danger: baseModeColors.danger,
  };
}

/**
 * Resolves effective DesignTokens for a UI/UX Style, optionally adapted to a
 * user-selected Color Palette (DesignFoundationSeed) and optional Color Mode override.
 * - When palette is null/undefined, returns the UI style's authentic light or dark palette.
 * - When palette is selected, adopts the palette's colors & mode, or adapts surfaces when
 *   override.colorMode forces the opposite theme.
 */
export function resolveDesignTokens(
  palette: DesignFoundationSeed | null | undefined,
  override?: DesignTokensOverride | null,
  uiStyleSlug?: DesignUiStyleSelection | string | null,
): DesignTokens {
  const isCustom = isCustomDesignUiStyle(uiStyleSlug);
  const styleDef = isCustom ? null : resolveDesignUiStyleBySlug(uiStyleSlug);
  const customPalette = override?.customPalette ?? null;
  const mode: "light" | "dark" =
    override?.colorMode ??
    customPalette?.mode ??
    (palette
      ? palette.tokens.mode
      : isCustom
        ? "light"
        : styleDef!.nativeTokens.mode);

  const native = isCustom
    ? mode === "dark"
      ? CUSTOM_STYLE_NATIVE_DARK_TOKENS
      : CUSTOM_STYLE_NATIVE_LIGHT_TOKENS
    : styleDef!.nativeTokens;
  const darkNativeColor = isCustom
    ? CUSTOM_STYLE_NATIVE_DARK_TOKENS.color
    : DARK_NATIVE_TOKENS_BY_STYLE[styleDef!.slug];

  let color: DesignTokens["color"];
  if (!palette) {
    color = mode === "dark" ? { ...darkNativeColor } : { ...native.color };
  } else if (mode === palette.tokens.mode) {
    color = { ...palette.tokens.color };
  } else {
    const baseModeColors = mode === "dark" ? darkNativeColor : native.color;
    color = adaptPaletteColorsToMode(palette.tokens.color, baseModeColors, mode);
  }

  if (!palette && customPalette) {
    const surfaceAlt =
      customPalette.surfaceAlt ??
      mixHex(
        customPalette.surface,
        customPalette.text,
        mode === "dark" ? 0.08 : 0.04,
      );
    const muted =
      customPalette.muted ??
      mixHex(
        customPalette.text,
        customPalette.surface,
        mode === "dark" ? 0.34 : 0.38,
      );
    const border =
      customPalette.border ??
      mixHex(
        customPalette.text,
        customPalette.surface,
        mode === "dark" ? 0.2 : 0.14,
      );
    color = {
      bg: customPalette.bg,
      surface: customPalette.surface,
      surfaceAlt,
      text: customPalette.text,
      muted,
      border,
      primary: customPalette.primary,
      primaryContrast: color.primaryContrast,
      accent: customPalette.accent ?? customPalette.primary,
      success: customPalette.success ?? color.success,
      warning: customPalette.warning ?? color.warning,
      danger: customPalette.danger ?? color.danger,
    };
  }

  if (override?.primary && isValidHexColor(override.primary.trim())) {
    const contrast = pickReadableContrast(override.primary.trim());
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

  const presetMult = override?.radiusPreset
    ? RADIUS_MULTIPLIER[override.radiusPreset]
    : 1;
  const baseRadius = native.radius;
  const radius =
    styleDef?.slug === "neo-brutalism" && override?.radiusPreset === "round"
      ? { sm: 6, md: 10, lg: 16 }
      : {
          sm: Math.max(0, Math.round(baseRadius.sm * presetMult)),
          md: Math.max(0, Math.round(baseRadius.md * presetMult)),
          lg: Math.max(0, Math.round(baseRadius.lg * presetMult)),
        };

  const font = {
    display: native.font.display,
    body: native.font.body,
    mono: native.font.mono,
  };

  const shadow = {
    s1: native.shadow.s1,
    s2: native.shadow.s2,
  };

  return {
    mode,
    color,
    font,
    radius,
    space: [...native.space] as DesignTokens["space"],
    shadow,
    text: { ...native.text },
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
  uiStyleSlug?: DesignUiStyleSelection | string | null,
  effectLevel?: DesignEffectLevel | null,
  radiusPreset?: DesignRadiusPreset | null,
): string {
  const isCustom = isCustomDesignUiStyle(uiStyleSlug);
  const chartPalette = resolveChartPalette(tokens);
  const fxHighlight =
    tokens.mode === "dark"
      ? "color-mix(in srgb, var(--vk-color-text) 14%, transparent)"
      : "color-mix(in srgb, #FFFFFF 76%, var(--vk-color-surface))";
  const fxShadow =
    tokens.mode === "dark"
      ? "color-mix(in srgb, #000000 48%, transparent)"
      : "color-mix(in srgb, var(--vk-color-text) 14%, transparent)";

  if (isCustom) {
    const customLines = [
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
      `  --vk-btn-radius: ${tokens.radius.sm}px;`,
      `  --vk-btn-border: 1px solid ${tokens.color.border};`,
      `  --vk-btn-shadow: none;`,
      `  --vk-btn-shadow-hover: ${tokens.shadow.s1};`,
      `  --vk-btn-hover-transform: ${effectLevel === "calm" ? "none" : "translateY(-1px)"};`,
      `  --vk-btn-active-transform: scale(0.98);`,
      `  --vk-card-border: 1px solid ${tokens.color.border};`,
      `  --vk-card-shadow: ${tokens.shadow.s1};`,
      `  --vk-dur-instant: 80ms;`,
      `  --vk-dur-fast: 150ms;`,
      `  --vk-dur-base: 210ms;`,
      `  --vk-dur-slow: 300ms;`,
      `  --vk-ease: cubic-bezier(0.22, 1, 0.36, 1);`,
      `  --vk-fx-highlight: ${fxHighlight};`,
      `  --vk-fx-shadow: ${fxShadow};`,
      `  --vk-chart-1: ${chartPalette.chart1};`,
      `  --vk-chart-2: ${chartPalette.chart2};`,
      `  --vk-chart-3: ${chartPalette.chart3};`,
      `  --vk-chart-4: ${chartPalette.chart4};`,
      `  --vk-icon-stroke: 1.75px;`,
      `  --vk-dna-radius-control: ${tokens.radius.sm}px;`,
      `  --vk-dna-radius-card: ${tokens.radius.md}px;`,
      `  --vk-dna-radius-chip: 9999px;`,
      `  --vk-dna-radius-modal: ${tokens.radius.lg}px;`,
      `  --vk-dna-radius-badge: 9999px;`,
      `  --vk-dna-edge-width: 1px;`,
      `  --vk-dna-edge-style: solid;`,
      `  --vk-dna-edge-color: ${tokens.color.border};`,
      `  --vk-dna-divider: 1px solid ${tokens.color.border};`,
      `  --vk-dna-shadow-rest: ${tokens.shadow.s1};`,
      `  --vk-dna-shadow-hover: ${effectLevel === "calm" ? tokens.shadow.s1 : tokens.shadow.s2};`,
      `  --vk-dna-shadow-press: none;`,
      `  --vk-dna-shadow-modal: ${tokens.shadow.s2};`,
      `  --vk-dna-shadow-inset: none;`,
      `  --vk-dna-card-bg: ${tokens.color.surface};`,
      `  --vk-dna-panel-bg: ${tokens.color.surfaceAlt};`,
      `  --vk-dna-modal-bg: ${tokens.color.surface};`,
      `  --vk-dna-backdrop-bg: color-mix(in srgb, ${tokens.color.text} 42%, transparent);`,
      `  --vk-dna-heading-weight: 700;`,
      `  --vk-dna-heading-tracking: -0.02em;`,
      `  --vk-dna-label-case: none;`,
      `  --vk-dna-label-tracking: 0em;`,
      `  --vk-dna-body-leading: 1.55;`,
      `  --vk-dna-value-font: ${tokens.font.mono};`,
      `  --vk-dna-pad-y: 8px;`,
      `  --vk-dna-pad-x: 16px;`,
      `  --vk-dna-card-pad: 16px;`,
      `  --vk-dna-stack-gap: 12px;`,
      `  --vk-dna-section-gap: 24px;`,
      `  --vk-dna-check-radius: 4px;`,
      `  --vk-dna-switch-radius: 9999px;`,
      `  --vk-dna-switch-thumb-radius: 9999px;`,
      `  --vk-dna-dropdown-radius: ${tokens.radius.sm}px;`,
      `  --vk-dna-dropdown-bg: ${tokens.color.surface};`,
      `  --vk-dna-dropdown-border: 1px solid ${tokens.color.border};`,
      `  --vk-dna-dropdown-shadow: ${tokens.shadow.s2};`,
      `  --vk-dna-dropdown-opt-radius: 6px;`,
    ];
    if (platform === "mobile" || platform === "both") {
      customLines.push("  --vk-safe-top: 47px;", "  --vk-safe-bottom: 34px;");
    }
    return `:root {\n${customLines.join("\n")}\n}`;
  }

  const styleDef = resolveDesignUiStyleBySlug(uiStyleSlug);
  const mod = styleDef.modifiers;
  const kit = resolveStyleKit(styleDef.slug);
  const dna = kit.dna;
  const isCalm = effectLevel === "calm";
  const hasRadiusOverride = radiusPreset === "sharp" || radiusPreset === "round";
  const effectiveBtnRadius = hasRadiusOverride
    ? `${tokens.radius.md}px`
    : mod.btnRadius;
  const effectiveControlRadius = hasRadiusOverride
    ? `${tokens.radius.sm}px`
    : dna.shape.control;
  const effectiveCardRadius = hasRadiusOverride
    ? `${tokens.radius.md}px`
    : dna.shape.card;
  const effectiveModalRadius = hasRadiusOverride
    ? `${tokens.radius.lg}px`
    : dna.shape.modal;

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
    `  --vk-btn-radius: ${effectiveBtnRadius};`,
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
    `  --vk-dna-radius-control: ${effectiveControlRadius};`,
    `  --vk-dna-radius-card: ${effectiveCardRadius};`,
    `  --vk-dna-radius-chip: ${dna.shape.chip};`,
    `  --vk-dna-radius-modal: ${effectiveModalRadius};`,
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

  if (platform === "mobile" || platform === "both") {
    lines.push("  --vk-safe-top: 47px;", "  --vk-safe-bottom: 34px;");
  }

  return `:root {\n${lines.join("\n")}\n}`;
}

function collectGoogleFontFamilies(
  tokensList: readonly DesignTokens[],
): string[] {
  const families = new Set<string>();
  const extractFamily = (stack: string) => {
    const first = stack.split(",")[0]?.trim().replace(/^['"]|['"]$/g, "");
    if (first && !SYSTEM_FONT_FAMILIES.has(first)) {
      families.add(first);
    }
  };

  for (const tokens of tokensList) {
    extractFamily(tokens.font.display);
    extractFamily(tokens.font.body);
    extractFamily(tokens.font.mono);
  }

  if (families.size === 0) {
    families.add("Inter");
  }

  return [...families];
}

function formatGoogleFontsHref(families: readonly string[]): string {
  const query = families
    .map((f) => {
      const w = FONT_WEIGHT_SPEC.get(f) ?? "400;500;600;700";
      return `family=${encodeURIComponent(f)}:wght@${w}`;
    })
    .join("&");

  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

export function buildGoogleFontsHref(tokens: DesignTokens): string {
  return formatGoogleFontsHref(collectGoogleFontFamilies([tokens]));
}

export function buildCatalogGoogleFontsHref(
  foundations: ReadonlyArray<{ tokens: DesignTokens }>,
): string {
  const allTokens = [
    ...foundations.map((f) => f.tokens),
    ...DESIGN_UI_STYLES.map((s) => s.nativeTokens),
  ];
  return formatGoogleFontsHref(collectGoogleFontFamilies(allTokens));
}
