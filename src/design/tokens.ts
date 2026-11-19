import { pickReadableContrast } from "@/design/contrast";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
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

export function resolveDesignTokens(
  foundation: DesignFoundationSeed,
  override?: DesignTokensOverride | null,
): DesignTokens {
  const base = foundation.tokens;
  let primary = base.color.primary;
  let primaryContrast = base.color.primaryContrast;

  if (override?.primary) {
    const contrast = pickReadableContrast(override.primary);
    if (contrast.ok) {
      primary = override.primary.trim();
      primaryContrast = contrast.contrastHex;
    }
  }

  const mult = override?.radiusPreset
    ? RADIUS_MULTIPLIER[override.radiusPreset]
    : 1;

  return {
    ...base,
    color: {
      ...base.color,
      primary,
      primaryContrast,
    },
    radius: {
      sm: Math.max(0, Math.round(base.radius.sm * mult)),
      md: Math.max(0, Math.round(base.radius.md * mult)),
      lg: Math.max(0, Math.round(base.radius.lg * mult)),
    },
  };
}

export function renderCssVariables(
  tokens: DesignTokens,
  platform: DesignPlatform,
): string {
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
  ];

  if (platform === "mobile") {
    lines.push("  --vk-safe-top: 47px;", "  --vk-safe-bottom: 34px;");
  }

  return `:root {\n${lines.join("\n")}\n}`;
}

export function buildGoogleFontsHref(tokens: DesignTokens): string {
  const families = new Set<string>();
  const extractPrimaryFamily = (stack: string) => {
    const first = stack.split(",")[0]?.trim().replace(/^['"]|['"]$/g, "");
    if (
      first &&
      !["system-ui", "sans-serif", "serif", "monospace", "Georgia", "ui-monospace"].includes(first)
    ) {
      families.add(first);
    }
  };
  extractPrimaryFamily(tokens.font.display);
  extractPrimaryFamily(tokens.font.body);
  extractPrimaryFamily(tokens.font.mono);

  if (families.size === 0) {
    families.add("Inter");
  }

  const query = [...families]
    .map((f) => `family=${encodeURIComponent(f)}:wght@400;500;600;700`)
    .join("&");

  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

