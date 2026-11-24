import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import type { DesignBackgroundPatternTone } from "@/lib/schemas/design";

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
    if (styleDef.slug === "maximalism" && !params.scopeSelector) {
      return `body.vk-style-maximalism:not([data-vk-pattern]) {\n  background-image: none;\n}`;
    }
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
    const buildNeutralRule = (
      bg: string,
      soft: string,
      subtle: string,
      bubbleAccent: string,
      isDarkNeutral: boolean,
    ): string => {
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

  const shellSuffix = params.scopeSelector
    ? ""
    : " background-attachment: scroll; --vk-pattern-shell-bg: transparent;";

  return `${lightTarget} {\n  ${lightRuleBody}${shellSuffix}\n}\n${darkTarget} {\n  ${darkRuleBody}${shellSuffix}\n}`;
}
