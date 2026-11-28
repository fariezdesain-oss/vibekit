import type { DesignTokens } from "@/design/foundations/catalog";
import { resolveChartPalette } from "@/design/tokens";
import { extractPrimaryFontName } from "@/design/typography";
import type { DesignCustomPalette, DesignPlatform } from "@/lib/schemas/design";

interface W3cTokenLeaf<T = string> {
  $type: string;
  $value: T;
  $description?: string;
}

export interface FigmaVariablesDocument {
  $metadata: {
    format: "w3c-design-tokens";
    projectTitle: string;
    platform: DesignPlatform;
    uiStyle: string;
    mode: "light" | "dark";
    paletteSource: "custom" | "preset";
    exportedAt: string;
  };
  color: {
    bg: W3cTokenLeaf;
    surface: W3cTokenLeaf;
    surfaceAlt: W3cTokenLeaf;
    text: W3cTokenLeaf;
    muted: W3cTokenLeaf;
    border: W3cTokenLeaf;
    primary: W3cTokenLeaf;
    primaryContrast: W3cTokenLeaf;
    accent: W3cTokenLeaf;
    success: W3cTokenLeaf;
    warning: W3cTokenLeaf;
    danger: W3cTokenLeaf;
    chart: {
      1: W3cTokenLeaf;
      2: W3cTokenLeaf;
      3: W3cTokenLeaf;
      4: W3cTokenLeaf;
    };
  };
  typography: {
    fontFamily: {
      display: W3cTokenLeaf;
      body: W3cTokenLeaf;
      mono: W3cTokenLeaf;
    };
    fontSize: {
      xs: W3cTokenLeaf;
      sm: W3cTokenLeaf;
      md: W3cTokenLeaf;
      lg: W3cTokenLeaf;
      xl: W3cTokenLeaf;
      "2xl": W3cTokenLeaf;
      "3xl": W3cTokenLeaf;
    };
  };
  radius: {
    sm: W3cTokenLeaf;
    md: W3cTokenLeaf;
    lg: W3cTokenLeaf;
  };
  spacing: Record<string, W3cTokenLeaf>;
  shadow: {
    s1: W3cTokenLeaf;
    s2: W3cTokenLeaf;
  };
}

/**
 * Builds a W3C Design Tokens JSON document compatible with Figma Variables
 * and Tokens Studio imports from resolved DesignKit project tokens.
 */
export function buildFigmaVariablesJson(params: {
  projectTitle: string;
  platform: DesignPlatform;
  uiStyle: string;
  tokens: DesignTokens;
  customPalette?: DesignCustomPalette | null;
  exportedAt?: string;
}): FigmaVariablesDocument {
  const { tokens } = params;
  const chart = resolveChartPalette(tokens);
  const spacing: Record<string, W3cTokenLeaf> = {};
  tokens.space.forEach((px, idx) => {
    spacing[String(idx + 1)] = {
      $type: "dimension",
      $value: `${px}px`,
    };
  });

  return {
    $metadata: {
      format: "w3c-design-tokens",
      projectTitle: params.projectTitle,
      platform: params.platform,
      uiStyle: params.uiStyle,
      mode: tokens.mode,
      paletteSource: params.customPalette ? "custom" : "preset",
      exportedAt: params.exportedAt ?? new Date().toISOString(),
    },
    color: {
      bg: { $type: "color", $value: tokens.color.bg },
      surface: { $type: "color", $value: tokens.color.surface },
      surfaceAlt: { $type: "color", $value: tokens.color.surfaceAlt },
      text: { $type: "color", $value: tokens.color.text },
      muted: { $type: "color", $value: tokens.color.muted },
      border: { $type: "color", $value: tokens.color.border },
      primary: { $type: "color", $value: tokens.color.primary },
      primaryContrast: {
        $type: "color",
        $value: tokens.color.primaryContrast,
      },
      accent: { $type: "color", $value: tokens.color.accent },
      success: { $type: "color", $value: tokens.color.success },
      warning: { $type: "color", $value: tokens.color.warning },
      danger: { $type: "color", $value: tokens.color.danger },
      chart: {
        1: { $type: "color", $value: chart.chart1 },
        2: { $type: "color", $value: chart.chart2 },
        3: { $type: "color", $value: chart.chart3 },
        4: { $type: "color", $value: chart.chart4 },
      },
    },
    typography: {
      fontFamily: {
        display: {
          $type: "fontFamily",
          $value: extractPrimaryFontName(tokens.font.display, "Plus Jakarta Sans"),
        },
        body: {
          $type: "fontFamily",
          $value: extractPrimaryFontName(tokens.font.body, "Inter"),
        },
        mono: {
          $type: "fontFamily",
          $value: extractPrimaryFontName(tokens.font.mono, "JetBrains Mono"),
        },
      },
      fontSize: {
        xs: { $type: "dimension", $value: `${tokens.text.xs}px` },
        sm: { $type: "dimension", $value: `${tokens.text.sm}px` },
        md: { $type: "dimension", $value: `${tokens.text.md}px` },
        lg: { $type: "dimension", $value: `${tokens.text.lg}px` },
        xl: { $type: "dimension", $value: `${tokens.text.xl}px` },
        "2xl": { $type: "dimension", $value: `${tokens.text["2xl"]}px` },
        "3xl": { $type: "dimension", $value: `${tokens.text["3xl"]}px` },
      },
    },
    radius: {
      sm: { $type: "dimension", $value: `${tokens.radius.sm}px` },
      md: { $type: "dimension", $value: `${tokens.radius.md}px` },
      lg: { $type: "dimension", $value: `${tokens.radius.lg}px` },
    },
    spacing,
    shadow: {
      s1: { $type: "shadow", $value: tokens.shadow.s1 },
      s2: { $type: "shadow", $value: tokens.shadow.s2 },
    },
  };
}
