import * as csstree from "css-tree";
import { mixHex } from "@/design/contrast";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderBaseKitCss } from "@/design/styles/kit/base";
import { renderDropdownKitCss } from "@/design/styles/kit/dropdown-dna";
import { renderMotionKitCss } from "@/design/styles/kit/motion";
import { resolveMotionStackProfile } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderSidebarHoverKitCss } from "@/design/styles/kit/sidebar-hover-dna";
import { buildGoogleFontsHref, renderCssVariables } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

export function generateFrameNonce(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  if (typeof btoa === "function") {
    let binary = "";
    for (const byte of bytes) {
      binary += String.fromCharCode(byte);
    }
    return btoa(binary);
  }
  return Buffer.from(bytes).toString("base64");
}

const SAFE_NONCE_RE = /^[A-Za-z0-9+/=_-]{8,128}$/;

export function resolveSafeFrameNonce(nonce?: string): string {
  if (typeof nonce === "string" && SAFE_NONCE_RE.test(nonce)) {
    return nonce;
  }
  return generateFrameNonce();
}

/**
 * Generates CSS variable overrides for the active kit's native tokens
 * (--nb-*, --cl-*, --gl-*, --mx-*, --nm-*) when a Color Palette or primary override
 * is selected. Returns empty string when using the style's authentic native palette.
 */
export function renderKitPaletteBridgeCss(params: {
  uiStyle?: DesignUiStyleSlug | string | null;
  tokens: DesignTokens;
  hasCustomPalette: boolean;
  hasPrimaryOverride?: boolean;
  scopeSelector?: string;
}): string {
  if (!params.hasCustomPalette && !params.hasPrimaryOverride) {
    return "";
  }

  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const c = params.tokens.color;
  const isDark = params.tokens.mode === "dark";
  const targetSel = params.scopeSelector
    ? params.scopeSelector
    : ':root, [data-theme="dark"]';
  const bodySel = params.scopeSelector ? params.scopeSelector : "body";

  const onlyPrimary = !params.hasCustomPalette && Boolean(params.hasPrimaryOverride);

  switch (styleDef.slug) {
    case "neo-brutalism": {
      if (onlyPrimary) {
        return `${targetSel} {\n  --nb-primary: ${c.primary};\n  --nb-yellow: ${c.primary};\n}`;
      }
      return `${targetSel} {
  --nb-bg: ${c.bg};
  --nb-paper: ${c.bg};
  --nb-surface: ${c.surface};
  --nb-white: ${c.surface};
  --nb-gray: ${c.surfaceAlt};
  --nb-fg: ${c.text};
  --nb-ink: ${c.text};
  --nb-primary: ${c.primary};
  --nb-yellow: ${c.primary};
  --nb-secondary: ${c.accent};
  --nb-accent: ${c.accent};
  --nb-blue: ${c.accent};
  --nb-pink: ${mixHex(c.accent, c.primary, 0.45)};
  --nb-green: ${c.success};
  --nb-red: ${c.danger};
  --nb-border: var(--nb-bw) solid ${c.border};
  --nb-shadow-sm: 3px 3px 0 ${c.border};
  --nb-shadow: 5px 5px 0 ${c.border};
  --nb-shadow-lg: 8px 8px 0 ${c.border};
}
${bodySel} .nb-btn--primary { background: ${c.primary}; color: ${c.primaryContrast}; }
${bodySel} .nb-btn--white { background: ${c.surface}; color: ${c.text}; }`;
    }

    case "claymorphism": {
      if (onlyPrimary) {
        return `${targetSel} {\n  --cl-primary: ${c.primary};\n  --cl-purple: ${c.primary};\n}`;
      }
      const hiColor = isDark ? mixHex(c.surface, "#FFFFFF", 0.35) : "#FFFFFF";
      const loColor = isDark ? "#070912" : mixHex(c.primary, "#0B1020", 0.55);
      return `${targetSel} {
  --cl-bg: ${c.bg};
  --cl-surface: ${c.surface};
  --cl-field: ${c.surfaceAlt};
  --cl-gray: ${c.border};
  --cl-fg: ${c.text};
  --cl-ink: ${c.text};
  --cl-on: ${c.primaryContrast};
  --cl-muted: ${c.muted};
  --cl-primary: ${c.primary};
  --cl-purple: ${c.primary};
  --cl-secondary: ${c.accent};
  --cl-accent: ${c.accent};
  --cl-blue: ${c.accent};
  --cl-hi: ${hiColor};
  --cl-lo: ${loColor};
  --cl-hi-amt: ${isDark ? "18%" : "72%"};
  --cl-lo-amt: ${isDark ? "54%" : "24%"};
}
${bodySel} .cl-btn--primary { color: ${c.primaryContrast}; }
${bodySel} .cl-btn--white { color: ${c.text}; }`;
    }

    case "glassmorphism": {
      if (onlyPrimary) {
        return `${targetSel} {\n  --gl-blue: ${c.primary};\n  --gl-primary: linear-gradient(135deg, ${c.primary}, ${c.accent});\n  --gl-on-primary: ${c.primaryContrast};\n}`;
      }
      const bgGrad = `linear-gradient(135deg, ${mixHex(c.bg, c.primary, 0.16)} 0%, ${c.bg} 48%, ${mixHex(c.bg, c.accent, 0.18)} 100%)`;
      const glassFill = isDark
        ? `color-mix(in srgb, ${c.surface} 68%, transparent)`
        : `color-mix(in srgb, ${c.surface} 52%, transparent)`;
      const glassFill2 = isDark
        ? `color-mix(in srgb, ${c.surface} 82%, transparent)`
        : `color-mix(in srgb, ${c.surface} 74%, transparent)`;
      const glassBorder = isDark
        ? `color-mix(in srgb, ${c.text} 22%, transparent)`
        : `rgba(255, 255, 255, 0.72)`;
      return `${targetSel} {
  --gl-ink: ${c.text};
  --gl-muted: ${c.muted};
  --gl-bg: ${bgGrad};
  --gl-blob-1: ${c.primary};
  --gl-blob-2: ${c.accent};
  --gl-blob-3: ${mixHex(c.primary, c.accent, 0.5)};
  --gl-blue: ${c.primary};
  --gl-violet: ${c.accent};
  --gl-primary: linear-gradient(135deg, ${c.primary}, ${c.accent});
  --gl-on-primary: ${c.primaryContrast};
  --gl-glass: ${glassFill};
  --gl-glass-2: ${glassFill2};
  --gl-border: ${glassBorder};
  --gl-line: color-mix(in srgb, ${c.text} 16%, transparent);
}`;
    }

    case "liquid-glass": {
      if (onlyPrimary) {
        return `${targetSel} {\n  --nb-primary: color-mix(in srgb, ${c.primary} 28%, ${c.surface});\n  --nb-accent: ${c.primary};\n}`;
      }
      const surfaceMix = isDark
        ? `color-mix(in srgb, ${c.surface} 72%, transparent)`
        : `color-mix(in srgb, ${c.surface} 62%, transparent)`;
      const borderColor = isDark
        ? `color-mix(in srgb, ${c.text} 16%, transparent)`
        : `rgba(255, 255, 255, 0.82)`;
      const liquidBodySel =
        isDark && !params.scopeSelector ? '[data-theme="dark"] body' : bodySel;
      return `${targetSel} {
  --nb-bg: ${c.bg};
  --nb-paper: ${c.bg};
  --nb-fg: ${c.text};
  --nb-ink: ${c.text};
  --nb-surface: ${surfaceMix};
  --nb-gray: ${c.surfaceAlt};
  --nb-primary: color-mix(in srgb, ${c.primary} 24%, ${c.surface});
  --nb-secondary: color-mix(in srgb, ${c.accent} 24%, ${c.surface});
  --nb-accent: ${c.accent};
  --nb-border: 1px solid ${borderColor};
}
${liquidBodySel} {
  background:
    radial-gradient(ellipse at 12% 8%, color-mix(in srgb, ${c.primary} 28%, transparent), transparent 38%),
    radial-gradient(ellipse at 88% 18%, color-mix(in srgb, ${c.accent} 24%, transparent), transparent 36%),
    linear-gradient(145deg, ${c.bg}, ${mixHex(c.bg, c.surface, 0.5)});
  background-attachment: fixed;
}
${bodySel} .nb-card {
  background: linear-gradient(145deg, color-mix(in srgb, ${c.surface} 80%, transparent), color-mix(in srgb, ${c.surfaceAlt} 56%, transparent));
  border-color: ${borderColor};
}
${bodySel} .nb-btn--primary {
  background: ${c.primary};
  color: ${c.primaryContrast};
}
${bodySel} .nb-btn--white {
  background: ${surfaceMix};
  color: ${c.text};
}`;
    }

    case "maximalism": {
      if (onlyPrimary) {
        return `${targetSel} {\n  --mx-primary: ${c.primary};\n  --mx-yellow: ${c.primary};\n}`;
      }
      return `${targetSel} {
  --mx-bg: ${c.bg};
  --mx-paper: ${c.bg};
  --mx-surface: ${c.surface};
  --mx-white: ${c.surface};
  --mx-gray: ${c.surfaceAlt};
  --mx-fg: ${c.text};
  --mx-ink: ${c.text};
  --mx-primary: ${c.primary};
  --mx-yellow: ${c.primary};
  --mx-secondary: ${c.accent};
  --mx-accent: ${c.accent};
  --mx-pink: ${c.accent};
  --mx-blue: ${mixHex(c.primary, c.accent, 0.5)};
  --mx-border: var(--mx-bw) solid ${c.border};
  --mx-shadow-sm: 4px 4px 0 ${c.accent}, 7px 7px 0 ${c.border};
  --mx-shadow: 6px 6px 0 ${c.primary}, 10px 10px 0 ${c.border};
  --mx-shadow-lg: 8px 8px 0 ${c.primary}, 14px 14px 0 ${c.accent}, 18px 18px 0 ${c.border};
}
${bodySel} .mx-btn--primary { background: ${c.primary}; color: ${c.primaryContrast}; }
${bodySel} .mx-btn--white { background: ${c.surface}; color: ${c.text}; }`;
    }

    case "neumorphism": {
      if (onlyPrimary) {
        return `${targetSel} {\n  --nm-primary: ${c.primary};\n  --nm-blue: ${c.primary};\n  --nm-on-primary: ${c.primaryContrast};\n}`;
      }
      const nmLight = isDark
        ? mixHex(c.bg, "#FFFFFF", 0.14)
        : mixHex(c.bg, "#FFFFFF", 0.72);
      const nmDark = isDark
        ? mixHex(c.bg, "#000000", 0.48)
        : mixHex(c.bg, "#1E293B", 0.24);
      return `${targetSel} {
  --nm-bg: ${c.bg};
  --nm-surface: ${c.bg};
  --nm-light: ${nmLight};
  --nm-dark: ${nmDark};
  --nm-fg: ${c.text};
  --nm-muted: ${c.muted};
  --nm-line: color-mix(in srgb, ${nmDark} 45%, transparent);
  --nm-blue: ${c.primary};
  --nm-primary: ${c.primary};
  --nm-on-primary: ${c.primaryContrast};
  --nm-pink: ${c.accent};
}`;
    }
  }
}

export function renderKitRadiusBridgeCss(params: {
  uiStyle?: DesignUiStyleSlug | string | null;
  tokens: DesignTokens;
  radiusPreset?: DesignRadiusPreset | null;
  scopeSelector?: string;
}): string {
  if (!params.radiusPreset || params.radiusPreset === "medium") {
    return "";
  }
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const targetSel = params.scopeSelector ?? ":root";
  const bodySel = params.scopeSelector ?? "body";
  const r = params.tokens.radius;

  switch (styleDef.slug) {
    case "neo-brutalism":
      return `${targetSel} {\n  --nb-radius: ${r.md}px;\n  --nb-radius-soft: ${r.lg}px;\n}`;
    case "claymorphism":
      return `${targetSel} {\n  --cl-r-sm: ${r.sm}px;\n  --cl-r-btn: ${r.md}px;\n  --cl-r-card: ${r.lg}px;\n  --cl-r-lg: ${r.lg}px;\n}`;
    case "glassmorphism":
      return `${targetSel} {\n  --gl-radius-sm: ${r.sm}px;\n  --gl-radius: ${r.md}px;\n  --gl-radius-lg: ${r.lg}px;\n}`;
    case "liquid-glass":
      return `${targetSel} {\n  --nb-radius: ${r.md}px;\n  --nb-radius-soft: ${r.lg}px;\n}\n${bodySel} .nb-card {\n  border-radius: ${r.md}px;\n}`;
    case "maximalism":
      return `${targetSel} {\n  --mx-radius: ${r.md}px;\n  --mx-radius-soft: ${r.lg}px;\n}`;
    case "neumorphism":
      return `${targetSel} {\n  --nm-radius-sm: ${r.sm}px;\n  --nm-radius: ${r.md}px;\n  --nm-radius-lg: ${r.lg}px;\n}`;
  }
}

/**
 * Generates CSS for the selected background pattern on `body[data-vk-pattern="..."]`
 * (or scoped selector for preview cards), emitting both light-mode and dark-mode
 * rules so patterns adapt cleanly across theme switches.
 */
export function renderBackgroundPatternCss(params: {
  uiStyle?: DesignUiStyleSlug | string | null;
  patternId?: string | null;
  tone?: DesignBackgroundPatternTone | null;
  scopeSelector?: string;
}): string {
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const pattern = resolveDesignUiStylePattern(styleDef.slug, params.patternId);
  if (pattern.id === "none") {
    return "";
  }

  const tone: DesignBackgroundPatternTone =
    params.tone === "colored" ? "colored" : "neutral";
  const p = styleDef.cssPrefix;
  const lightTarget = params.scopeSelector
    ? `${params.scopeSelector}[data-vk-pattern="${pattern.id}"]`
    : `body[data-vk-pattern="${pattern.id}"][data-vk-pattern-tone="${tone}"]`;
  const darkTarget = params.scopeSelector
    ? `${params.scopeSelector}[data-theme="dark"][data-vk-pattern="${pattern.id}"]`
    : `html[data-theme="dark"] body[data-vk-pattern="${pattern.id}"][data-vk-pattern-tone="${tone}"]`;

  const bgVar =
    styleDef.slug === "glassmorphism"
      ? "var(--gl-bg)"
      : `var(--${p}-bg, var(--vk-color-bg))`;
  const isGlass = styleDef.slug === "glassmorphism";
  const inkVar =
    styleDef.slug === "neumorphism"
      ? "var(--nm-dark, var(--vk-color-border))"
      : isGlass
        ? "var(--gl-line, var(--vk-color-border))"
        : `var(--${p}-ink, var(--vk-color-text))`;
  const darkInkVar =
    styleDef.slug === "neumorphism"
      ? "var(--nm-fg, #E6EAF2)"
      : isGlass
        ? "#EEF1FF"
        : `var(--${p}-ink, var(--vk-color-text, #F8FAFC))`;
  const primaryVar = `var(--${p}-primary, var(--vk-color-primary))`;
  const accentVar = `var(--${p}-accent, var(--vk-color-accent))`;

  const softInk = `color-mix(in srgb, ${inkVar} 16%, transparent)`;
  const subtleInk = `color-mix(in srgb, ${inkVar} 11%, transparent)`;
  const darkSoftInk = `color-mix(in srgb, ${darkInkVar} 18%, transparent)`;
  const darkSubtleInk = `color-mix(in srgb, ${darkInkVar} 12%, transparent)`;
  const softPrimary = `color-mix(in srgb, ${primaryVar} 24%, transparent)`;
  const softAccent = `color-mix(in srgb, ${accentVar} 22%, transparent)`;

  let lightRuleBody = "";
  let darkRuleBody = "";

  if (tone === "colored") {
    if (styleDef.slug === "neo-brutalism") {
      switch (pattern.id) {
        case "dots":
          lightRuleBody = `background-color: var(--nb-yellow, #FFD93D); background-image: radial-gradient(var(--nb-ink, #161616) 1.5px, transparent 1.5px); background-size: 16px 16px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nb-yellow, #FFD93D) 18%, var(--nb-bg, #1B1B1F)); background-image: radial-gradient(color-mix(in srgb, var(--nb-yellow, #FFD93D) 64%, #FBF9F3) 1.5px, transparent 1.5px); background-size: 16px 16px;`;
          break;
        case "grid":
          lightRuleBody = `background-color: var(--nb-paper, #FBF9F3); background-image: linear-gradient(color-mix(in srgb, var(--nb-pink, #FF7AB6) 28%, transparent) 2px, transparent 2px), linear-gradient(90deg, color-mix(in srgb, var(--nb-blue, #6FA8FF) 28%, transparent) 2px, transparent 2px); background-size: 32px 32px;`;
          darkRuleBody = `background-color: var(--nb-bg, #1B1B1F); background-image: linear-gradient(color-mix(in srgb, var(--nb-pink, #FF7AB6) 28%, transparent) 2px, transparent 2px), linear-gradient(90deg, color-mix(in srgb, var(--nb-blue, #6FA8FF) 28%, transparent) 2px, transparent 2px); background-size: 32px 32px;`;
          break;
        case "stripes":
          lightRuleBody = `background: repeating-linear-gradient(45deg, var(--nb-yellow, #FFD93D) 0 14px, var(--nb-ink, #161616) 14px 28px);`;
          darkRuleBody = `background: repeating-linear-gradient(45deg, var(--nb-bg, #1B1B1F) 0 14px, color-mix(in srgb, var(--nb-yellow, #FFD93D) 22%, var(--nb-bg, #1B1B1F)) 14px 28px);`;
          break;
        case "checker":
          lightRuleBody = `background: conic-gradient(var(--nb-ink, #161616) 25%, var(--nb-yellow, #FFD93D) 0 50%, var(--nb-ink, #161616) 0 75%, var(--nb-yellow, #FFD93D) 0) 0 0 / 32px 32px;`;
          darkRuleBody = `background: conic-gradient(color-mix(in srgb, var(--nb-yellow, #FFD93D) 20%, var(--nb-bg, #1B1B1F)) 25%, var(--nb-bg, #1B1B1F) 0 50%, color-mix(in srgb, var(--nb-yellow, #FFD93D) 20%, var(--nb-bg, #1B1B1F)) 0 75%, var(--nb-bg, #1B1B1F) 0) 0 0 / 32px 32px;`;
          break;
        case "zigzag":
          lightRuleBody = `background-color: var(--nb-yellow, #FFD93D); background-image: linear-gradient(135deg, var(--nb-ink, #161616) 25%, transparent 25%), linear-gradient(225deg, var(--nb-ink, #161616) 25%, transparent 25%), linear-gradient(315deg, var(--nb-ink, #161616) 25%, transparent 25%), linear-gradient(45deg, var(--nb-ink, #161616) 25%, transparent 25%); background-position: -16px 0, -16px 0, 0 0, 0 0; background-size: 32px 32px;`;
          darkRuleBody = `background-color: var(--nb-bg, #1B1B1F); background-image: linear-gradient(135deg, color-mix(in srgb, var(--nb-yellow, #FFD93D) 24%, transparent) 25%, transparent 25%), linear-gradient(225deg, color-mix(in srgb, var(--nb-yellow, #FFD93D) 24%, transparent) 25%, transparent 25%), linear-gradient(315deg, color-mix(in srgb, var(--nb-pink, #FF7AB6) 18%, transparent) 25%, transparent 25%), linear-gradient(45deg, color-mix(in srgb, var(--nb-pink, #FF7AB6) 18%, transparent) 25%, transparent 25%); background-position: -16px 0, -16px 0, 0 0, 0 0; background-size: 32px 32px;`;
          break;
        case "plus":
          lightRuleBody = `background-color: var(--nb-blue, #6FA8FF); background-image: radial-gradient(circle, var(--nb-ink, #161616) 2px, transparent 2.5px); background-size: 20px 20px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nb-blue, #6FA8FF) 18%, var(--nb-bg, #1B1B1F)); background-image: radial-gradient(circle, color-mix(in srgb, var(--nb-blue, #6FA8FF) 58%, #FBF9F3) 2px, transparent 2.5px); background-size: 20px 20px;`;
          break;
        case "lines":
          lightRuleBody = `background-color: var(--nb-pink, #FF7AB6); background-image: repeating-linear-gradient(0deg, var(--nb-ink, #161616) 0 3px, transparent 3px 14px);`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nb-pink, #FF7AB6) 16%, var(--nb-bg, #1B1B1F)); background-image: repeating-linear-gradient(0deg, color-mix(in srgb, var(--nb-pink, #FF7AB6) 34%, transparent) 0 2.5px, transparent 2.5px 14px);`;
          break;
        case "halftone":
          lightRuleBody = `background-color: var(--nb-yellow, #FFD93D); background-image: radial-gradient(circle, var(--nb-ink, #161616) 28%, transparent 30%); background-size: 14px 14px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nb-yellow, #FFD93D) 14%, var(--nb-bg, #1B1B1F)); background-image: radial-gradient(circle, color-mix(in srgb, var(--nb-yellow, #FFD93D) 26%, transparent) 28%, transparent 30%); background-size: 14px 14px;`;
          break;
        case "waves":
          lightRuleBody = `background-color: var(--nb-green, #5EE0A0); background-image: radial-gradient(circle at 50% 0, transparent 11px, var(--nb-ink, #161616) 12px 15px, transparent 16px); background-size: 32px 16px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nb-green, #5EE0A0) 15%, var(--nb-bg, #1B1B1F)); background-image: radial-gradient(circle at 50% 0, transparent 11px, color-mix(in srgb, var(--nb-green, #5EE0A0) 36%, transparent) 12px 15px, transparent 16px); background-size: 32px 16px;`;
          break;
      }
    } else if (styleDef.slug === "claymorphism") {
      switch (pattern.id) {
        case "dots":
          lightRuleBody = `background-color: var(--cl-purple, #A99BFF); background-image: radial-gradient(color-mix(in srgb, var(--cl-ink, #2D2760) 24%, transparent) 2.5px, transparent 3px); background-size: 20px 20px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--cl-purple, #A99BFF) 24%, var(--cl-bg, #25223F)); background-image: radial-gradient(rgba(241, 238, 255, 0.24) 2.5px, transparent 3px); background-size: 20px 20px;`;
          break;
        case "grid":
          lightRuleBody = `background-color: var(--cl-blue, #8EC5FF); background-image: linear-gradient(rgba(255,255,255,0.42) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.42) 2px, transparent 2px); background-size: 30px 30px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--cl-blue, #8EC5FF) 20%, var(--cl-bg, #25223F)); background-image: linear-gradient(rgba(241,238,255,0.14) 2px, transparent 2px), linear-gradient(90deg, rgba(241,238,255,0.14) 2px, transparent 2px); background-size: 30px 30px;`;
          break;
        case "stripes":
          lightRuleBody = `background-color: var(--cl-pink, #FF9EC7); background-image: repeating-linear-gradient(135deg, transparent 0 16px, rgba(255,255,255,0.42) 16px 32px);`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--cl-pink, #FF9EC7) 20%, var(--cl-bg, #25223F)); background-image: repeating-linear-gradient(135deg, transparent 0 16px, rgba(241,238,255,0.12) 16px 32px);`;
          break;
        case "checker":
          lightRuleBody = `background-color: var(--cl-blue, #8EC5FF); background-image: conic-gradient(rgba(255,255,255,0.42) 25%, transparent 0 50%, rgba(255,255,255,0.42) 0 75%, transparent 0); background-size: 40px 40px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--cl-blue, #8EC5FF) 20%, var(--cl-bg, #25223F)); background-image: conic-gradient(rgba(241,238,255,0.12) 25%, transparent 0 50%, rgba(241,238,255,0.12) 0 75%, transparent 0); background-size: 40px 40px;`;
          break;
        case "bubbles":
          lightRuleBody = `background-color: var(--cl-green, #7FE3B5); background-image: radial-gradient(circle at 22% 30%, rgba(255,255,255,0.58) 0 14px, transparent 15px), radial-gradient(circle at 70% 24%, rgba(255,255,255,0.42) 0 22px, transparent 23px), radial-gradient(circle at 56% 74%, rgba(255,255,255,0.52) 0 12px, transparent 13px);`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--cl-green, #7FE3B5) 18%, var(--cl-bg, #25223F)); background-image: radial-gradient(circle at 22% 30%, rgba(255,255,255,0.16) 0 14px, transparent 15px), radial-gradient(circle at 70% 24%, rgba(255,255,255,0.11) 0 22px, transparent 23px), radial-gradient(circle at 56% 74%, rgba(255,255,255,0.14) 0 12px, transparent 13px);`;
          break;
        case "waves":
          lightRuleBody = `background-color: var(--cl-yellow, #FFD97A); background-image: radial-gradient(circle at 50% 0, transparent 12px, rgba(255,255,255,0.48) 13px 18px, transparent 19px); background-size: 36px 18px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--cl-yellow, #FFD97A) 17%, var(--cl-bg, #25223F)); background-image: radial-gradient(circle at 50% 0, transparent 12px, rgba(255,255,255,0.16) 13px 18px, transparent 19px); background-size: 36px 18px;`;
          break;
      }
    } else if (styleDef.slug === "glassmorphism") {
      switch (pattern.id) {
        case "aurora":
          lightRuleBody = `background-image: radial-gradient(circle at 15% 20%, color-mix(in srgb, var(--gl-blue, #3A59DB) 55%, transparent), transparent 45%), radial-gradient(circle at 85% 80%, color-mix(in srgb, var(--gl-pink, #D63A8E) 55%, transparent), transparent 45%), radial-gradient(circle at 60% 20%, color-mix(in srgb, var(--gl-cyan, #0A7F9F) 45%, transparent), transparent 40%), ${bgVar};`;
          darkRuleBody = `background-image: radial-gradient(circle at 15% 20%, color-mix(in srgb, var(--gl-blue, #8DA2FF) 36%, transparent), transparent 48%), radial-gradient(circle at 85% 80%, color-mix(in srgb, var(--gl-pink, #FF86BE) 32%, transparent), transparent 48%), radial-gradient(circle at 60% 20%, color-mix(in srgb, var(--gl-cyan, #5AD3F0) 28%, transparent), transparent 44%), ${bgVar};`;
          break;
        case "dots":
          lightRuleBody = `background-image: radial-gradient(color-mix(in srgb, var(--gl-violet, #6B4DE0) 32%, transparent) 2px, transparent 2px), ${bgVar}; background-size: 16px 16px, auto;`;
          darkRuleBody = `background-image: radial-gradient(color-mix(in srgb, var(--gl-violet, #AE9BFF) 34%, transparent) 2px, transparent 2px), ${bgVar}; background-size: 16px 16px, auto;`;
          break;
        case "grid":
          lightRuleBody = `background-image: linear-gradient(color-mix(in srgb, var(--gl-blue, #3A59DB) 22%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--gl-pink, #D63A8E) 22%, transparent) 1px, transparent 1px), ${bgVar}; background-size: 28px 28px, 28px 28px, auto;`;
          darkRuleBody = `background-image: linear-gradient(color-mix(in srgb, var(--gl-blue, #8DA2FF) 20%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--gl-pink, #FF86BE) 20%, transparent) 1px, transparent 1px), ${bgVar}; background-size: 28px 28px, 28px 28px, auto;`;
          break;
        case "stripes":
          lightRuleBody = `background-image: repeating-linear-gradient(45deg, transparent 0 12px, rgba(255,255,255,0.28) 12px 24px), ${bgVar};`;
          darkRuleBody = `background-image: repeating-linear-gradient(45deg, transparent 0 12px, rgba(255,255,255,0.10) 12px 24px), ${bgVar};`;
          break;
        case "checker":
          lightRuleBody = `background-image: conic-gradient(rgba(255,255,255,0.28) 25%, transparent 0 50%, rgba(255,255,255,0.28) 0 75%, transparent 0), ${bgVar}; background-size: 32px 32px, auto;`;
          darkRuleBody = `background-image: conic-gradient(rgba(255,255,255,0.10) 25%, transparent 0 50%, rgba(255,255,255,0.10) 0 75%, transparent 0), ${bgVar}; background-size: 32px 32px, auto;`;
          break;
        case "plus":
          lightRuleBody = `background-image: radial-gradient(circle, color-mix(in srgb, var(--gl-blue, #3A59DB) 32%, transparent) 2px, transparent 2.5px), ${bgVar}; background-size: 22px 22px, auto;`;
          darkRuleBody = `background-image: radial-gradient(circle, color-mix(in srgb, var(--gl-blue, #8DA2FF) 34%, transparent) 2px, transparent 2.5px), ${bgVar}; background-size: 22px 22px, auto;`;
          break;
        case "lines":
          lightRuleBody = `background-image: repeating-linear-gradient(0deg, rgba(255,255,255,0.32) 0 1.5px, transparent 1.5px 14px), ${bgVar};`;
          darkRuleBody = `background-image: repeating-linear-gradient(0deg, rgba(255,255,255,0.12) 0 1.5px, transparent 1.5px 14px), ${bgVar};`;
          break;
        case "halftone":
          lightRuleBody = `background-image: radial-gradient(circle, color-mix(in srgb, var(--gl-pink, #D63A8E) 26%, transparent) 28%, transparent 30%), ${bgVar}; background-size: 14px 14px, auto;`;
          darkRuleBody = `background-image: radial-gradient(circle, color-mix(in srgb, var(--gl-pink, #FF86BE) 22%, transparent) 28%, transparent 30%), ${bgVar}; background-size: 14px 14px, auto;`;
          break;
        case "waves":
          lightRuleBody = `background-image: radial-gradient(circle at 50% 0, transparent 11px, rgba(255,255,255,0.38) 12px 14px, transparent 15px), ${bgVar}; background-size: 32px 16px, auto;`;
          darkRuleBody = `background-image: radial-gradient(circle at 50% 0, transparent 11px, rgba(255,255,255,0.14) 12px 14px, transparent 15px), ${bgVar}; background-size: 32px 16px, auto;`;
          break;
      }
    } else if (styleDef.slug === "liquid-glass") {
      const tintA = "color-mix(in srgb, var(--vk-color-primary) 26%, var(--vk-color-bg))";
      const tintB = "color-mix(in srgb, var(--vk-color-accent) 26%, var(--vk-color-bg))";
      const tintInk = "color-mix(in srgb, var(--nb-ink, var(--vk-color-text)) 22%, transparent)";
      const darkBase = "var(--nb-bg, #0c1525)";
      const darkTintA = `color-mix(in srgb, var(--vk-color-primary, #4a8fe7) 20%, ${darkBase})`;
      const darkTintB = `color-mix(in srgb, var(--vk-color-accent, #5aa8ee) 20%, ${darkBase})`;
      const darkGlow = "rgba(169, 216, 255, 0.16)";
      switch (pattern.id) {
        case "dots":
          lightRuleBody = `background-color: ${tintA}; background-image: radial-gradient(${tintInk} 2px, transparent 2px); background-size: 16px 16px;`;
          darkRuleBody = `background-color: ${darkTintA}; background-image: radial-gradient(${darkGlow} 2px, transparent 2px); background-size: 16px 16px;`;
          break;
        case "grid":
          lightRuleBody = `background-color: var(--vk-color-bg); background-image: linear-gradient(rgba(255,255,255,0.6) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,255,255,0.6) 1.5px, transparent 1.5px), linear-gradient(135deg, ${tintA}, ${tintB}); background-size: 28px 28px, 28px 28px, auto;`;
          darkRuleBody = `background-color: ${darkBase}; background-image: linear-gradient(rgba(169,216,255,0.14) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(169,216,255,0.14) 1.5px, transparent 1.5px), linear-gradient(135deg, ${darkTintA}, ${darkTintB}); background-size: 28px 28px, 28px 28px, auto;`;
          break;
        case "stripes":
          lightRuleBody = `background: repeating-linear-gradient(45deg, ${tintA} 0 14px, ${tintB} 14px 28px);`;
          darkRuleBody = `background: repeating-linear-gradient(45deg, ${darkTintA} 0 14px, ${darkTintB} 14px 28px);`;
          break;
        case "checker":
          lightRuleBody = `background-color: ${tintA}; background-image: conic-gradient(rgba(255,255,255,0.5) 25%, transparent 0 50%, rgba(255,255,255,0.5) 0 75%, transparent 0); background-size: 32px 32px;`;
          darkRuleBody = `background-color: ${darkTintA}; background-image: conic-gradient(rgba(255,255,255,0.09) 25%, transparent 0 50%, rgba(255,255,255,0.09) 0 75%, transparent 0); background-size: 32px 32px;`;
          break;
        case "zigzag":
          lightRuleBody = `background-color: ${tintA}; background-image: linear-gradient(135deg, rgba(255,255,255,0.55) 25%, transparent 25%), linear-gradient(225deg, rgba(255,255,255,0.55) 25%, transparent 25%); background-position: -16px 0, -16px 0; background-size: 32px 32px;`;
          darkRuleBody = `background-color: ${darkTintA}; background-image: linear-gradient(135deg, rgba(169,216,255,0.14) 25%, transparent 25%), linear-gradient(225deg, rgba(169,216,255,0.14) 25%, transparent 25%); background-position: -16px 0, -16px 0; background-size: 32px 32px;`;
          break;
        case "plus":
          lightRuleBody = `background-color: ${tintB}; background-image: radial-gradient(circle, ${tintInk} 2px, transparent 2.5px); background-size: 20px 20px;`;
          darkRuleBody = `background-color: ${darkTintB}; background-image: radial-gradient(circle, ${darkGlow} 2px, transparent 2.5px); background-size: 20px 20px;`;
          break;
        case "lines":
          lightRuleBody = `background-color: ${tintB}; background-image: repeating-linear-gradient(0deg, rgba(255,255,255,0.55) 0 2px, transparent 2px 12px);`;
          darkRuleBody = `background-color: ${darkTintB}; background-image: repeating-linear-gradient(0deg, rgba(169,216,255,0.14) 0 2px, transparent 2px 12px);`;
          break;
        case "halftone":
          lightRuleBody = `background-color: ${tintA}; background-image: radial-gradient(circle, ${tintInk} 26%, transparent 28%); background-size: 14px 14px;`;
          darkRuleBody = `background-color: ${darkTintA}; background-image: radial-gradient(circle, ${darkGlow} 26%, transparent 28%); background-size: 14px 14px;`;
          break;
        case "waves":
          lightRuleBody = `background-color: ${tintB}; background-image: radial-gradient(circle at 50% 0, transparent 11px, rgba(255,255,255,0.65) 12px 15px, transparent 16px); background-size: 32px 16px;`;
          darkRuleBody = `background-color: ${darkTintB}; background-image: radial-gradient(circle at 50% 0, transparent 11px, rgba(169,216,255,0.20) 12px 15px, transparent 16px); background-size: 32px 16px;`;
          break;
      }
    } else if (styleDef.slug === "maximalism") {
      switch (pattern.id) {
        case "dots":
          lightRuleBody = `background-color: var(--mx-paper, #FFF6E8); background-image: radial-gradient(var(--mx-pink, #FF4FA3) 2px, transparent 2px); background-size: 18px 18px;`;
          darkRuleBody = `background-color: var(--mx-bg, #21113D); background-image: radial-gradient(color-mix(in srgb, var(--mx-pink, #FF4FA3) 65%, #FFF6E8) 2px, transparent 2px); background-size: 18px 18px;`;
          break;
        case "grid":
          lightRuleBody = `background-color: var(--mx-paper, #FFF6E8); background-image: linear-gradient(color-mix(in srgb, var(--mx-purple, #A58BFF) 34%, transparent) 2px, transparent 2px), linear-gradient(90deg, color-mix(in srgb, var(--mx-blue, #36D6E7) 34%, transparent) 2px, transparent 2px); background-size: 28px 28px;`;
          darkRuleBody = `background-color: var(--mx-bg, #21113D); background-image: linear-gradient(color-mix(in srgb, var(--mx-purple, #A58BFF) 34%, transparent) 2px, transparent 2px), linear-gradient(90deg, color-mix(in srgb, var(--mx-blue, #36D6E7) 32%, transparent) 2px, transparent 2px); background-size: 28px 28px;`;
          break;
        case "stripes":
          lightRuleBody = `background: repeating-linear-gradient(45deg, var(--mx-yellow, #FFE14D) 0 12px, var(--mx-pink, #FF4FA3) 12px 24px, var(--mx-blue, #36D6E7) 24px 36px);`;
          darkRuleBody = `background: repeating-linear-gradient(45deg, color-mix(in srgb, var(--mx-yellow, #FFE14D) 18%, var(--mx-bg, #21113D)) 0 12px, color-mix(in srgb, var(--mx-pink, #FF4FA3) 22%, var(--mx-bg, #21113D)) 12px 24px, color-mix(in srgb, var(--mx-blue, #36D6E7) 20%, var(--mx-bg, #21113D)) 24px 36px);`;
          break;
        case "checker":
          lightRuleBody = `background: conic-gradient(var(--mx-ink, #21113D) 25%, #FFFFFF 0 50%, var(--mx-ink, #21113D) 0 75%, #FFFFFF 0) 0 0 / 32px 32px;`;
          darkRuleBody = `background: conic-gradient(color-mix(in srgb, var(--mx-purple, #A58BFF) 24%, var(--mx-bg, #21113D)) 25%, var(--mx-bg, #21113D) 0 50%, color-mix(in srgb, var(--mx-purple, #A58BFF) 24%, var(--mx-bg, #21113D)) 0 75%, var(--mx-bg, #21113D) 0) 0 0 / 32px 32px;`;
          break;
        case "zigzag":
          lightRuleBody = `background-color: var(--mx-yellow, #FFE14D); background-image: linear-gradient(135deg, var(--mx-ink, #21113D) 25%, transparent 25%), linear-gradient(225deg, var(--mx-ink, #21113D) 25%, transparent 25%), linear-gradient(315deg, var(--mx-ink, #21113D) 25%, transparent 25%), linear-gradient(45deg, var(--mx-ink, #21113D) 25%, transparent 25%); background-position: -16px 0, -16px 0, 0 0, 0 0; background-size: 32px 32px;`;
          darkRuleBody = `background-color: var(--mx-bg, #21113D); background-image: linear-gradient(135deg, color-mix(in srgb, var(--mx-yellow, #FFE14D) 22%, transparent) 25%, transparent 25%), linear-gradient(225deg, color-mix(in srgb, var(--mx-yellow, #FFE14D) 22%, transparent) 25%, transparent 25%), linear-gradient(315deg, color-mix(in srgb, var(--mx-pink, #FF4FA3) 22%, transparent) 25%, transparent 25%), linear-gradient(45deg, color-mix(in srgb, var(--mx-pink, #FF4FA3) 22%, transparent) 25%, transparent 25%); background-position: -16px 0, -16px 0, 0 0, 0 0; background-size: 32px 32px;`;
          break;
        case "plus":
          lightRuleBody = `background-color: var(--mx-blue, #36D6E7); background-image: radial-gradient(circle, var(--mx-ink, #21113D) 2px, transparent 2.5px); background-size: 20px 20px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--mx-blue, #36D6E7) 18%, var(--mx-bg, #21113D)); background-image: radial-gradient(circle, color-mix(in srgb, var(--mx-blue, #36D6E7) 58%, #FFF6E8) 2px, transparent 2.5px); background-size: 20px 20px;`;
          break;
        case "lines":
          lightRuleBody = `background-color: var(--mx-pink, #FF4FA3); background-image: repeating-linear-gradient(0deg, var(--mx-ink, #21113D) 0 3px, transparent 3px 14px);`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--mx-pink, #FF4FA3) 18%, var(--mx-bg, #21113D)); background-image: repeating-linear-gradient(0deg, color-mix(in srgb, var(--mx-pink, #FF4FA3) 34%, transparent) 0 2.5px, transparent 2.5px 14px);`;
          break;
        case "halftone":
          lightRuleBody = `background-color: var(--mx-yellow, #FFE14D); background-image: radial-gradient(circle, var(--mx-ink, #21113D) 28%, transparent 30%); background-size: 14px 14px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--mx-yellow, #FFE14D) 14%, var(--mx-bg, #21113D)); background-image: radial-gradient(circle, color-mix(in srgb, var(--mx-yellow, #FFE14D) 26%, transparent) 28%, transparent 30%); background-size: 14px 14px;`;
          break;
        case "waves":
          lightRuleBody = `background-color: var(--mx-green, #A7E635); background-image: radial-gradient(circle at 50% 0, transparent 11px, var(--mx-ink, #21113D) 12px 15px, transparent 16px); background-size: 32px 16px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--mx-green, #A7E635) 14%, var(--mx-bg, #21113D)); background-image: radial-gradient(circle at 50% 0, transparent 11px, color-mix(in srgb, var(--mx-green, #A7E635) 34%, transparent) 12px 15px, transparent 16px); background-size: 32px 16px;`;
          break;
      }
    } else if (styleDef.slug === "neumorphism") {
      switch (pattern.id) {
        case "dots":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-blue, #4C6BEA) 14%, var(--nm-bg, #E0E5EC)); background-image: radial-gradient(color-mix(in srgb, var(--nm-blue, #4C6BEA) 35%, transparent) 1.8px, transparent 2px); background-size: 16px 16px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-blue, #7C93FF) 16%, var(--nm-bg, #292D35)); background-image: radial-gradient(color-mix(in srgb, var(--nm-blue, #7C93FF) 38%, transparent) 1.8px, transparent 2px); background-size: 16px 16px;`;
          break;
        case "grid":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-blue, #4C6BEA) 12%, var(--nm-bg, #E0E5EC)); background-image: linear-gradient(color-mix(in srgb, var(--nm-blue, #4C6BEA) 18%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--nm-pink, #E0538A) 18%, transparent) 1px, transparent 1px); background-size: 28px 28px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-blue, #7C93FF) 14%, var(--nm-bg, #292D35)); background-image: linear-gradient(color-mix(in srgb, var(--nm-blue, #7C93FF) 20%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--nm-pink, #FF7FAE) 20%, transparent) 1px, transparent 1px); background-size: 28px 28px;`;
          break;
        case "stripes":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-pink, #E0538A) 14%, var(--nm-bg, #E0E5EC)); background-image: repeating-linear-gradient(45deg, transparent 0 12px, color-mix(in srgb, var(--nm-pink, #E0538A) 18%, transparent) 12px 24px);`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-pink, #FF7FAE) 15%, var(--nm-bg, #292D35)); background-image: repeating-linear-gradient(45deg, transparent 0 12px, color-mix(in srgb, var(--nm-pink, #FF7FAE) 16%, transparent) 12px 24px);`;
          break;
        case "checker":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-blue, #4C6BEA) 12%, var(--nm-bg, #E0E5EC)); background-image: conic-gradient(color-mix(in srgb, var(--nm-blue, #4C6BEA) 16%, transparent) 25%, transparent 0 50%, color-mix(in srgb, var(--nm-blue, #4C6BEA) 16%, transparent) 0 75%, transparent 0); background-size: 32px 32px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-blue, #7C93FF) 14%, var(--nm-bg, #292D35)); background-image: conic-gradient(color-mix(in srgb, var(--nm-blue, #7C93FF) 16%, transparent) 25%, transparent 0 50%, color-mix(in srgb, var(--nm-blue, #7C93FF) 16%, transparent) 0 75%, transparent 0); background-size: 32px 32px;`;
          break;
        case "zigzag":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-purple, #7B5FE0) 14%, var(--nm-bg, #E0E5EC)); background-image: linear-gradient(135deg, color-mix(in srgb, var(--nm-purple, #7B5FE0) 18%, transparent) 25%, transparent 25%), linear-gradient(225deg, color-mix(in srgb, var(--nm-purple, #7B5FE0) 18%, transparent) 25%, transparent 25%); background-position: -16px 0, -16px 0; background-size: 32px 32px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-purple, #A28BFF) 15%, var(--nm-bg, #292D35)); background-image: linear-gradient(135deg, color-mix(in srgb, var(--nm-purple, #A28BFF) 18%, transparent) 25%, transparent 25%), linear-gradient(225deg, color-mix(in srgb, var(--nm-purple, #A28BFF) 18%, transparent) 25%, transparent 25%); background-position: -16px 0, -16px 0; background-size: 32px 32px;`;
          break;
        case "plus":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-green, #1F9D74) 14%, var(--nm-bg, #E0E5EC)); background-image: radial-gradient(circle, color-mix(in srgb, var(--nm-green, #1F9D74) 36%, transparent) 2px, transparent 2.5px); background-size: 22px 22px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-green, #4FD1A1) 15%, var(--nm-bg, #292D35)); background-image: radial-gradient(circle, color-mix(in srgb, var(--nm-green, #4FD1A1) 36%, transparent) 2px, transparent 2.5px); background-size: 22px 22px;`;
          break;
        case "lines":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-yellow, #C98A12) 15%, var(--nm-bg, #E0E5EC)); background-image: repeating-linear-gradient(0deg, color-mix(in srgb, var(--nm-yellow, #C98A12) 22%, transparent) 0 2px, transparent 2px 14px);`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-yellow, #F2BE55) 14%, var(--nm-bg, #292D35)); background-image: repeating-linear-gradient(0deg, color-mix(in srgb, var(--nm-yellow, #F2BE55) 22%, transparent) 0 2px, transparent 2px 14px);`;
          break;
        case "halftone":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-pink, #E0538A) 13%, var(--nm-bg, #E0E5EC)); background-image: radial-gradient(circle, color-mix(in srgb, var(--nm-pink, #E0538A) 22%, transparent) 28%, transparent 30%); background-size: 14px 14px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-pink, #FF7FAE) 14%, var(--nm-bg, #292D35)); background-image: radial-gradient(circle, color-mix(in srgb, var(--nm-pink, #FF7FAE) 22%, transparent) 28%, transparent 30%); background-size: 14px 14px;`;
          break;
        case "waves":
          lightRuleBody = `background-color: color-mix(in srgb, var(--nm-green, #1F9D74) 14%, var(--nm-bg, #E0E5EC)); background-image: radial-gradient(circle at 50% 0, transparent 11px, color-mix(in srgb, var(--nm-green, #1F9D74) 24%, transparent) 12px 14px, transparent 15px); background-size: 32px 16px;`;
          darkRuleBody = `background-color: color-mix(in srgb, var(--nm-green, #4FD1A1) 14%, var(--nm-bg, #292D35)); background-image: radial-gradient(circle at 50% 0, transparent 11px, color-mix(in srgb, var(--nm-green, #4FD1A1) 24%, transparent) 12px 14px, transparent 15px); background-size: 32px 16px;`;
          break;
      }
    }
  }

  if (!lightRuleBody) {
    const buildNeutralRule = (bg: string, soft: string, subtle: string, bubbleAccent: string, isDarkNeutral: boolean): string => {
      const prefixBg = isGlass ? "" : `background-color: ${bg}; `;
      const suffixBg = isGlass ? `, ${bg}` : "";
      const autoSize = isGlass ? ", auto" : "";
      switch (pattern.id) {
        case "dots":
          return `${prefixBg}background-image: radial-gradient(${soft} 2px, transparent 2px)${suffixBg}; background-size: 18px 18px${autoSize};`;
        case "grid":
          return `${prefixBg}background-image: linear-gradient(${subtle} 1.5px, transparent 1.5px), linear-gradient(90deg, ${subtle} 1.5px, transparent 1.5px)${suffixBg}; background-size: 28px 28px${suffixBg ? ", 28px 28px, auto" : ""};`;
        case "stripes":
          return `${prefixBg}background-image: repeating-linear-gradient(45deg, transparent 0 14px, ${subtle} 14px 28px)${suffixBg};`;
        case "checker":
          return `${prefixBg}background-image: conic-gradient(${subtle} 25%, transparent 0 50%, ${subtle} 0 75%, transparent 0)${suffixBg}; background-size: 32px 32px${autoSize};`;
        case "zigzag":
          return `${prefixBg}background-image: linear-gradient(135deg, ${subtle} 25%, transparent 25%), linear-gradient(225deg, ${subtle} 25%, transparent 25%), linear-gradient(315deg, ${subtle} 25%, transparent 25%), linear-gradient(45deg, ${subtle} 25%, transparent 25%)${suffixBg}; background-position: -16px 0, -16px 0, 0 0, 0 0${suffixBg ? ", 0 0" : ""}; background-size: 32px 32px${suffixBg ? ", 32px 32px, 32px 32px, 32px 32px, auto" : ""};`;
        case "plus":
          return `${prefixBg}background-image: radial-gradient(circle, ${soft} 2px, transparent 2.5px)${suffixBg}; background-size: 22px 22px${autoSize};`;
        case "lines":
          return `${prefixBg}background-image: repeating-linear-gradient(0deg, ${subtle} 0 2px, transparent 2px 14px)${suffixBg};`;
        case "halftone":
          return `${prefixBg}background-image: radial-gradient(circle, ${subtle} 26%, transparent 28%)${suffixBg}; background-size: 14px 14px${autoSize};`;
        case "waves":
          return `${prefixBg}background-image: radial-gradient(circle at 50% 0, transparent 11px, ${soft} 12px 14px, transparent 15px)${suffixBg}; background-size: 32px 16px${autoSize};`;
        case "bubbles":
          return `${prefixBg}background-image: radial-gradient(circle at 22% 30%, ${subtle} 0 18px, transparent 19px), radial-gradient(circle at 72% 24%, ${soft} 0 26px, transparent 27px), radial-gradient(circle at 56% 74%, ${isDarkNeutral ? bubbleAccent : "rgba(255,255,255,0.45)"} 0 14px, transparent 15px)${suffixBg};`;
        case "aurora":
          return `background-image: radial-gradient(circle at 15% 20%, ${softPrimary}, transparent 45%), radial-gradient(circle at 85% 80%, ${softAccent}, transparent 45%), ${bg};`;
        default:
          return "";
      }
    };

    lightRuleBody = buildNeutralRule(bgVar, softInk, subtleInk, softPrimary, false);
    darkRuleBody = buildNeutralRule(
      bgVar,
      darkSoftInk,
      darkSubtleInk,
      "color-mix(in srgb, var(--vk-color-primary, #7C6BF5) 14%, transparent)",
      true,
    );
  }

  if (!lightRuleBody) {
    return "";
  }

  return `${lightTarget} {\n  ${lightRuleBody}\n}\n${darkTarget} {\n  ${darkRuleBody}\n}`;
}

export function renderKitCss(
  slug: string | null | undefined,
  platform: DesignPlatform,
): string {
  const styleDef = resolveDesignUiStyleBySlug(slug);
  const kit = resolveStyleKit(styleDef.slug);
  const parts = [
    renderBaseKitCss(platform),
    renderMotionKitCss(kit.motion, kit.dials.motion),
    renderDropdownKitCss(kit.dna.controls.dropdown, kit.motion),
    renderSidebarHoverKitCss(kit.dna.controls.sidebarHover, kit.motion),
  ];
  if (kit.skinCss.trim().length > 0) {
    parts.push(kit.skinCss);
  }
  return parts.join("\n");
}

export function scopeCssToSelector(
  cssText: string,
  scopeSelector: string,
): string {
  if (!cssText.trim()) return "";
  const ast = csstree.parse(cssText);
  const scopeAst = csstree.parse(scopeSelector, {
    context: "selector",
  }) as csstree.Selector;

  const transformNode = (node: csstree.CssNode) => {
    if (node.type === "Atrule") {
      if (node.name.toLowerCase().endsWith("keyframes")) {
        return;
      }
      if (node.block) {
        for (const child of node.block.children) {
          transformNode(child);
        }
      }
      return;
    }

    if (node.type === "StyleSheet") {
      for (const child of node.children) {
        transformNode(child);
      }
      return;
    }

    if (node.type === "Rule" && node.prelude.type === "SelectorList") {
      for (const sel of node.prelude.children) {
        if (sel.type !== "Selector") continue;
        let hasRootOrBody = false;
        let lastReplacedData: csstree.CssNode | null = null;
        const isThemeOrPatternAttr = (candidate: csstree.CssNode): boolean =>
          candidate.type === "AttributeSelector" &&
          (candidate.name.name.toLowerCase() === "data-theme" ||
            candidate.name.name.toLowerCase() === "data-vk-pattern" ||
            candidate.name.name.toLowerCase() === "data-vk-pattern-tone");

        csstree.walk(sel, (inner, item, list) => {
          if (!list || !item) return;
          const isBodyOrHtmlType =
            inner.type === "TypeSelector" &&
            (inner.name.toLowerCase() === "body" ||
              inner.name.toLowerCase() === "html");
          const isRootPseudo =
            inner.type === "PseudoClassSelector" &&
            inner.name.toLowerCase() === "root";
          if (isBodyOrHtmlType || isRootPseudo) {
            if (
              hasRootOrBody &&
              item.prev?.data.type === "Combinator" &&
              item.prev.data.name === " " &&
              item.prev.prev?.data === lastReplacedData
            ) {
              list.remove(item.prev);
              list.remove(item);
              return;
            }
            hasRootOrBody = true;
            const clonedScope = csstree.clone(scopeAst) as csstree.Selector;
            const lastScopeData = clonedScope.children.last;
            if (
              item.prev?.data.type === "Combinator" &&
              item.prev.data.name === " " &&
              item.prev.prev &&
              !item.prev.prev.prev &&
              isThemeOrPatternAttr(item.prev.prev.data)
            ) {
              const leadingAttr = item.prev.prev;
              list.remove(item.prev);
              list.remove(item);
              list.insertList(clonedScope.children, leadingAttr);
              lastReplacedData = lastScopeData;
              return;
            }
            list.replace(item, clonedScope.children);
            lastReplacedData = lastScopeData;
          }
        });

        if (!hasRootOrBody) {
          const clonedScope = csstree.clone(scopeAst) as csstree.Selector;
          const firstChild = sel.children.first;
          const startsWithThemeOrPatternAttr = firstChild
            ? isThemeOrPatternAttr(firstChild)
            : false;
          if (!startsWithThemeOrPatternAttr) {
            sel.children.prependData({ type: "Combinator", name: " " });
          }
          sel.children.prependList(clonedScope.children);
        }
      }
    }
  };

  transformNode(ast);
  return csstree.generate(ast);
}

export function buildInteractiveStyleCss(
  uiStyleSlug?: DesignUiStyleSlug | string | null,
  scopeSelector = "",
): string {
  const styleDef = resolveDesignUiStyleBySlug(uiStyleSlug);
  const mod = styleDef.modifiers;
  const prefix = scopeSelector ? `${scopeSelector} ` : "";
  const rootTarget = scopeSelector
    ? `${scopeSelector}.vk-style-${styleDef.slug}`
    : `body.vk-style-${styleDef.slug}`;

  const nonKitBtn =
    ":not(.vk-btn):not(.nb-btn):not(.cl-btn):not(.gl-btn):not(.mx-btn):not(.nm-btn)";
  const btnBaseTarget = `button${nonKitBtn}, [role='button']${nonKitBtn}, input[type='submit']${nonKitBtn}, input[type='button']${nonKitBtn}, a.btn${nonKitBtn}, a[class*='btn-']${nonKitBtn}, a[class*='button']${nonKitBtn}`;
  const btnActiveTarget = `button${nonKitBtn}, [role='button']${nonKitBtn}, input[type='submit']${nonKitBtn}, input[type='button']${nonKitBtn}, a[data-vk-target]${nonKitBtn}, a[data-link]${nonKitBtn}`;
  const btnDisabledTarget = `button${nonKitBtn}, input[type='submit']${nonKitBtn}, input[type='button']${nonKitBtn}`;

  const rules = [
    `${prefix}:where(h1, h2, h3, h4) { font-family: var(--vk-font-display); }`,
    `${prefix}:where(${btnBaseTarget}) { cursor: pointer; border-radius: var(--vk-btn-radius); border: var(--vk-btn-border); box-shadow: var(--vk-btn-shadow); transition: transform 140ms ease, box-shadow 140ms ease, background-color 140ms ease, border-color 140ms ease, opacity 140ms ease; }`,
    `${prefix}:where(a[data-vk-target], a[data-link]) { cursor: pointer; transition: color 140ms ease, opacity 140ms ease, transform 140ms ease; }`,
    `@media (hover: hover) and (pointer: fine) { ${prefix}:where(${btnBaseTarget}):hover:not(:disabled):not([aria-disabled='true']) { transform: var(--vk-btn-hover-transform); box-shadow: var(--vk-btn-shadow-hover); opacity: 0.94; } ${prefix}:where(a[data-vk-target], a[data-link]):hover { opacity: 0.85; } }`,
    `${prefix}:where(${btnActiveTarget}):active:not(:disabled):not([aria-disabled='true']), ${prefix}:where(button${nonKitBtn}, [role='button']${nonKitBtn}).vk-btn-pressed { transform: var(--vk-btn-active-transform); }`,
    `${prefix}:where(${btnBaseTarget}, a):focus-visible { outline: 2px solid var(--vk-color-accent); outline-offset: 2px; }`,
    `${prefix}:where(${btnDisabledTarget}):disabled, ${prefix}:where([role='button']${nonKitBtn})[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; transform: none; }`,
    `${prefix}:where(.card, [data-vk-card='true']) { border: var(--vk-card-border); box-shadow: var(--vk-card-shadow); border-radius: var(--vk-radius-md); }`,
  ];

  if (mod.surfaceTintCss) {
    rules.push(`${rootTarget} { ${mod.surfaceTintCss} }`);
  }

  if (
    styleDef.slug === "glassmorphism" ||
    styleDef.slug === "liquid-glass"
  ) {
    rules.push(
      `${rootTarget} :where(.card, section, article, [data-vk-card='true'], .vk-dropdown-menu) { backdrop-filter: blur(14px); }`,
    );
  }

  return rules.join("\n");
}

export function renderScopedStylePreviewCss(params: {
  tokens: DesignTokens;
  platform: DesignPlatform;
  uiStyle?: DesignUiStyleSlug | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  scopeClass: string;
}): string {
  const scopeSelector = `.${params.scopeClass}`;
  const rawVars = renderCssVariables(
    params.tokens,
    params.platform,
    params.uiStyle,
    params.effectLevel,
    params.radiusPreset,
  );
  const scopedVars = rawVars.replace(/^:root\s*\{/, `${scopeSelector} {`);
  const scopedBase = `
${scopeSelector} {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background-color: var(--vk-color-bg);
  color: var(--vk-color-text);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  line-height: 1.5;
}
${scopeSelector}::before, ${scopeSelector}::after {
  position: absolute;
}`.trim();
  const scopedKit = scopeCssToSelector(
    renderKitCss(params.uiStyle, params.platform),
    scopeSelector,
  );
  const bridgeCss = [
    renderKitPaletteBridgeCss({
      uiStyle: params.uiStyle,
      tokens: params.tokens,
      hasCustomPalette: Boolean(params.hasCustomPalette),
      hasPrimaryOverride: Boolean(params.hasPrimaryOverride),
      scopeSelector,
    }),
    renderKitRadiusBridgeCss({
      uiStyle: params.uiStyle,
      tokens: params.tokens,
      radiusPreset: params.radiusPreset,
      scopeSelector,
    }),
  ]
    .filter(Boolean)
    .join("\n");
  const patternCss = renderBackgroundPatternCss({
    uiStyle: params.uiStyle,
    patternId: params.backgroundPattern,
    tone: params.backgroundPatternTone,
    scopeSelector,
  });
  const scopedStyle = buildInteractiveStyleCss(params.uiStyle, scopeSelector);
  return [scopedVars, scopedBase, scopedKit, bridgeCss, patternCss, scopedStyle]
    .filter(Boolean)
    .join("\n");
}

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeInlineScriptCode(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script");
}

export function renderFrameHtml(params: {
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
  includeInspector?: boolean;
  motionRuntimeCode?: string | null;
  nonce?: string;
}): { html: string; nonce: string } {
  const nonce = resolveSafeFrameNonce(params.nonce);
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const kit = resolveStyleKit(styleDef.slug);
  const activePattern = resolveDesignUiStylePattern(
    styleDef.slug,
    params.backgroundPattern,
  );
  const patternTone: DesignBackgroundPatternTone =
    params.backgroundPatternTone === "colored" ? "colored" : "neutral";
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
    params.effectLevel,
    params.radiusPreset,
  );
  const kitCss = renderKitCss(styleDef.slug, params.platform);
  const bridgeCss = [
    renderKitPaletteBridgeCss({
      uiStyle: styleDef.slug,
      tokens: params.tokens,
      hasCustomPalette: Boolean(params.hasCustomPalette),
      hasPrimaryOverride: Boolean(params.hasPrimaryOverride),
    }),
    renderKitRadiusBridgeCss({
      uiStyle: styleDef.slug,
      tokens: params.tokens,
      radiusPreset: params.radiusPreset,
    }),
  ]
    .filter(Boolean)
    .join("\n");
  const patternCss = renderBackgroundPatternCss({
    uiStyle: styleDef.slug,
    patternId: activePattern.id,
    tone: patternTone,
  });
  const styleCss = buildInteractiveStyleCss(styleDef.slug);
  const lang = params.language === "en" ? "en" : "id";
  const includeInspector = params.includeInspector ?? true;
  const safeMotionCode =
    typeof params.motionRuntimeCode === "string" &&
    params.motionRuntimeCode.trim().length > 0
      ? escapeInlineScriptCode(params.motionRuntimeCode)
      : null;
  const hasAnyScript = includeInspector || Boolean(safeMotionCode);

  const scriptSrcDirective = hasAnyScript
    ? `script-src 'nonce-${nonce}'`
    : "script-src 'none'";
  const csp = `default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; ${scriptSrcDirective}`;

  const baseCss = `
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background-color: var(--vk-color-bg);
  color: var(--vk-color-text);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}
html.lenis, html.lenis body { height: auto; }
.lenis.lenis-smooth { scroll-behavior: auto; }
.vk-screen {
  min-height: 100vh;
  padding-top: var(--vk-safe-top, 0px);
  padding-bottom: var(--vk-safe-bottom, 0px);
}
`.trim();

  const inspectorTag = includeInspector
    ? `<script nonce="${nonce}" id="vk-inspector">${getFrameInspectorScript()}</script>`
    : "";
  const motionTag = safeMotionCode
    ? `<script nonce="${nonce}" id="vk-motion-runtime">${safeMotionCode}</script>`
    : "";
  const motionProfileAttr = hasAnyScript
    ? (() => {
        const mp = resolveMotionStackProfile(
          styleDef.slug,
          params.effectLevel ?? "balanced",
        );
        const payload = JSON.stringify({
          lenis: mp.lenis,
          gsapWords: mp.gsapWords,
          motionCard: mp.motionCard,
        });
        return ` data-vk-motion-profile="${escapeHtmlAttr(payload)}"`;
      })()
    : "";

  const themeAttr = params.tokens.mode === "dark" ? ' data-theme="dark"' : "";
  const patternAttr =
    activePattern.id !== "none"
      ? ` data-vk-pattern="${escapeHtmlAttr(activePattern.id)}" data-vk-pattern-tone="${escapeHtmlAttr(patternTone)}"`
      : "";
  const bodyClass = `${params.platform === "mobile" ? "vk-mobile" : "vk-web"} vk-style-${styleDef.slug}`;

  const html = `<!doctype html>
<html lang="${lang}"${themeAttr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <link href="${fontsHref}" rel="stylesheet">
  <style id="vk-tokens">${cssVars}</style>
  <style id="vk-base">${baseCss}</style>
  <style id="vk-kit">${kitCss}</style>
  <style id="vk-kit-bridge">${bridgeCss}</style>
  <style id="vk-pattern">${patternCss}</style>
  <style id="vk-style">${styleCss}</style>
</head>
<body class="${bodyClass}"${patternAttr}${motionProfileAttr}>
${kit.asset.spriteSvg}
${params.sanitizedHtml}
${inspectorTag}
${motionTag}
</body>
</html>`;

  return { html, nonce };
}
