import * as csstree from "css-tree";
import { mixHex } from "@/design/contrast";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import {
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { renderBaseKitCss } from "@/design/styles/kit/base";
import { renderDropdownKitCss } from "@/design/styles/kit/dropdown-dna";
import { renderMotionKitCss } from "@/design/styles/kit/motion";
import { resolveMotionStackProfile } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderBackgroundPatternCss } from "@/design/styles/pattern-css";
import { renderSidebarHoverKitCss } from "@/design/styles/kit/sidebar-hover-dna";
import { sanitizeDesignCss } from "@/design/sanitize";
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
  uiStyle?: DesignUiStyleSelection | string | null;
  tokens: DesignTokens;
  hasCustomPalette: boolean;
  hasPrimaryOverride?: boolean;
  scopeSelector?: string;
}): string {
  if (isCustomDesignUiStyle(params.uiStyle)) {
    return "";
  }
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
  uiStyle?: DesignUiStyleSelection | string | null;
  tokens: DesignTokens;
  radiusPreset?: DesignRadiusPreset | null;
  scopeSelector?: string;
}): string {
  if (isCustomDesignUiStyle(params.uiStyle)) {
    return "";
  }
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

export { renderBackgroundPatternCss };

const PAGE_SHELL_SELECTOR_RE =
  /(?:^|[.\s>+~])(?:html|body|main|\.[a-z0-9_-]*(?:app|shell|wrap|wrapper|page|layout|screen|canvas|root)[a-z0-9_-]*)(?:$|[:.\[#\s>+~])/i;
const PAGE_SHELL_EXCLUDE_RE =
  /(?:aside|sidebar|__side|sidenav|topbar|navbar|modal|dialog|drawer|\b(?:nb|cl|gl|mx|nm|vk)-card\b)/i;
const PAGE_BG_VAR_VALUE_RE =
  /^var\(\s*--(?:vk-color-bg|nb-bg|nb-paper|cl-bg|gl-bg|mx-bg|mx-paper|nm-bg)\b/i;
const VIEWPORT_MIN_HEIGHT_RE = /\b100(?:d|s)?vh\b/i;

function isSimpleVarCall(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed.toLowerCase().startsWith("var(") || !trimmed.endsWith(")")) {
    return false;
  }
  let depth = 0;
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0 && i < trimmed.length - 1) {
        return false;
      }
    }
  }
  return depth === 0;
}

/**
 * Rewrites opaque solid page-bg declarations (`var(--vk-color-bg)` etc.) on full-viewport
 * page shell wrappers inside sanitized HTML to `var(--vk-pattern-shell-bg, <original>)`,
 * so active `<body data-vk-pattern>` background patterns remain visible while preserving
 * solid sidebars, cards, and fallback behavior when pattern is `none`.
 */
export function adaptPageShellBgForPattern(sanitizedHtml: string): string {
  if (!sanitizedHtml) return sanitizedHtml;

  let nextHtml = sanitizedHtml.replace(
    /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
    (fullMatch, openTag: string, cssBody: string, closeTag: string) => {
      if (!cssBody.trim() || !PAGE_BG_VAR_VALUE_RE.test(cssBody.replace(/[\s\S]*?(var\()/i, "$1")) && !/--(?:vk-color-bg|nb-bg|nb-paper|cl-bg|gl-bg|mx-bg|mx-paper|nm-bg)\b/i.test(cssBody)) {
        return fullMatch;
      }
      try {
        const ast = csstree.parse(cssBody);
        let modified = false;

        csstree.walk(ast, {
          visit: "Rule",
          enter(rule) {
            if (rule.prelude.type !== "SelectorList") return;
            const selectors: string[] = [];
            for (const sel of rule.prelude.children) {
              selectors.push(csstree.generate(sel));
            }
            const joinedSelectors = selectors.join(",");
            const hasViewportHeightDecl = rule.block.children.some((node) => {
              if (node.type !== "Declaration") return false;
              const p = node.property.toLowerCase();
              return (
                (p === "min-height" || p === "height") &&
                VIEWPORT_MIN_HEIGHT_RE.test(csstree.generate(node.value))
              );
            });
            const looksLikeShellSelector =
              selectors.some((sel) => PAGE_SHELL_SELECTOR_RE.test(sel)) &&
              !PAGE_SHELL_EXCLUDE_RE.test(joinedSelectors);

            if (!looksLikeShellSelector && !hasViewportHeightDecl) return;

            for (const node of rule.block.children) {
              if (node.type !== "Declaration") continue;
              const prop = node.property.toLowerCase();
              if (prop !== "background" && prop !== "background-color") continue;
              const rawVal = csstree.generate(node.value).trim();
              if (
                rawVal.includes("--vk-pattern-shell-bg") ||
                !PAGE_BG_VAR_VALUE_RE.test(rawVal) ||
                !isSimpleVarCall(rawVal)
              ) {
                continue;
              }
              node.value = csstree.parse(
                `var(--vk-pattern-shell-bg, ${rawVal})`,
                { context: "value" },
              ) as csstree.Value;
              modified = true;
            }
          },
        });

        return modified
          ? `${openTag}${csstree.generate(ast).replaceAll("<", "\\3c ")}${closeTag}`
          : fullMatch;
      } catch {
        return fullMatch;
      }
    },
  );

  nextHtml = nextHtml.replace(
    /(<(?:div|main|section)\b[^>]*\bstyle=)(["'])([^"']*)\2/gi,
    (fullMatch, prefix: string, quote: string, styleAttr: string) => {
      if (
        styleAttr.includes("--vk-pattern-shell-bg") ||
        !VIEWPORT_MIN_HEIGHT_RE.test(styleAttr)
      ) {
        return fullMatch;
      }
      const rewritten = styleAttr.replace(
        /\b(background(?:-color)?\s*:\s*)(var\(\s*--(?:vk-color-bg|nb-bg|nb-paper|cl-bg|gl-bg|mx-bg|mx-paper|nm-bg)\b[^;]*\))/gi,
        (declMatch, propPrefix: string, varExpr: string) =>
          isSimpleVarCall(varExpr)
            ? `${propPrefix}var(--vk-pattern-shell-bg, ${varExpr.trim()})`
            : declMatch,
      );
      return rewritten !== styleAttr
        ? `${prefix}${quote}${rewritten}${quote}`
        : fullMatch;
    },
  );

  return nextHtml;
}

export function renderKitCss(
  slug: string | null | undefined,
  platform: DesignPlatform,
): string {
  if (isCustomDesignUiStyle(slug)) {
    return renderBaseKitCss(platform);
  }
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
  uiStyleSlug?: DesignUiStyleSelection | string | null,
  scopeSelector = "",
): string {
  const isCustom = isCustomDesignUiStyle(uiStyleSlug);
  const styleDef = isCustom ? null : resolveDesignUiStyleBySlug(uiStyleSlug);
  const prefix = scopeSelector ? `${scopeSelector} ` : "";
  const nonKitBtn =
    ":not(.vk-btn):not(.nb-btn):not(.cl-btn):not(.gl-btn):not(.mx-btn):not(.nm-btn)";
  const btnBaseTarget = `button${nonKitBtn}, [role='button']${nonKitBtn}, input[type='submit']${nonKitBtn}, input[type='button']${nonKitBtn}, a.btn${nonKitBtn}, a[class*='btn-']${nonKitBtn}, a[class*='button']${nonKitBtn}`;
  const btnActiveTarget = `button${nonKitBtn}, [role='button']${nonKitBtn}, input[type='submit']${nonKitBtn}, input[type='button']${nonKitBtn}, a[data-vk-target]${nonKitBtn}, a[data-link]${nonKitBtn}`;
  const btnDisabledTarget = `button${nonKitBtn}, input[type='submit']${nonKitBtn}, input[type='button']${nonKitBtn}`;

  if (isCustom) {
    const customNonKit = ":not(.vk-btn)";
    const customBtnBase = `button${customNonKit}, [role='button']${customNonKit}, input[type='submit']${customNonKit}, input[type='button']${customNonKit}, a.btn${customNonKit}, a[class*='btn-']${customNonKit}, a[class*='button']${customNonKit}`;
    const customBtnActive = `button${customNonKit}, [role='button']${customNonKit}, input[type='submit']${customNonKit}, input[type='button']${customNonKit}, a[data-vk-target]${customNonKit}, a[data-link]${customNonKit}`;
    const customBtnDisabled = `button${customNonKit}, input[type='submit']${customNonKit}, input[type='button']${customNonKit}`;
    return [
      `${prefix}:where(h1, h2, h3, h4) { font-family: var(--vk-font-display); }`,
      `${prefix}:where(${customBtnBase}) { cursor: pointer; transition: transform 140ms ease, box-shadow 140ms ease, background-color 140ms ease, border-color 140ms ease, opacity 140ms ease; }`,
      `${prefix}:where(a[data-vk-target], a[data-link]) { cursor: pointer; transition: color 140ms ease, opacity 140ms ease, transform 140ms ease; }`,
      `@media (hover: hover) and (pointer: fine) { ${prefix}:where(${customBtnBase}):hover:not(:disabled):not([aria-disabled='true']) { transform: var(--vk-btn-hover-transform); opacity: 0.94; } ${prefix}:where(a[data-vk-target], a[data-link]):hover { opacity: 0.85; } }`,
      `${prefix}:where(${customBtnActive}):active:not(:disabled):not([aria-disabled='true']), ${prefix}:where(button${customNonKit}, [role='button']${customNonKit}).vk-btn-pressed { transform: var(--vk-btn-active-transform); }`,
      `${prefix}:where(${customBtnBase}, a):focus-visible { outline: 2px solid var(--vk-color-accent); outline-offset: 2px; }`,
      `${prefix}:where(${customBtnDisabled}):disabled, ${prefix}:where([role='button']${customNonKit})[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; transform: none; }`,
    ].join("\n");
  }

  const mod = styleDef!.modifiers;
  const rootTarget = scopeSelector
    ? `${scopeSelector}.vk-style-${styleDef!.slug}`
    : `body.vk-style-${styleDef!.slug}`;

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
    styleDef!.slug === "glassmorphism" ||
    styleDef!.slug === "liquid-glass"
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
  uiStyle?: DesignUiStyleSelection | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  sharedCss?: string | null;
  scopeClass: string;
}): string {
  const isCustomStyle = isCustomDesignUiStyle(params.uiStyle);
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
  const bridgeCss = isCustomStyle
    ? ""
    : [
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
  const patternCss = isCustomStyle
    ? ""
    : renderBackgroundPatternCss({
        uiStyle: params.uiStyle,
        patternId: params.backgroundPattern,
        tone: params.backgroundPatternTone,
        scopeSelector,
      });
  const scopedStyle = buildInteractiveStyleCss(params.uiStyle, scopeSelector);
  const safeSharedCss = params.sharedCss?.trim()
    ? sanitizeDesignCss(params.sharedCss).css
    : "";
  const scopedShared = safeSharedCss
    ? scopeCssToSelector(safeSharedCss, scopeSelector)
    : "";
  return [
    scopedVars,
    scopedBase,
    scopedKit,
    bridgeCss,
    patternCss,
    scopedStyle,
    scopedShared,
  ]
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
  uiStyle?: DesignUiStyleSelection | string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  sharedCss?: string | null;
  language?: string;
  includeInspector?: boolean;
  motionRuntimeCode?: string | null;
  canvasMode?: boolean;
  nonce?: string;
}): { html: string; nonce: string } {
  const nonce = resolveSafeFrameNonce(params.nonce);
  const isCustomStyle = isCustomDesignUiStyle(params.uiStyle);
  const styleDef = isCustomStyle ? null : resolveDesignUiStyleBySlug(params.uiStyle);
  const effectiveStyleKey: DesignUiStyleSelection = isCustomStyle
    ? "custom"
    : styleDef!.slug;
  const kit = styleDef ? resolveStyleKit(styleDef.slug) : null;
  const activePattern = styleDef
    ? resolveDesignUiStylePattern(styleDef.slug, params.backgroundPattern)
    : { id: "none", label: "Polos / Bawaan" };
  const patternTone: DesignBackgroundPatternTone =
    !isCustomStyle && params.backgroundPatternTone === "colored"
      ? "colored"
      : "neutral";
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    effectiveStyleKey,
    params.effectLevel,
    params.radiusPreset,
  );
  const kitCss = renderKitCss(effectiveStyleKey, params.platform);
  const bridgeCss = isCustomStyle
    ? ""
    : [
        renderKitPaletteBridgeCss({
          uiStyle: effectiveStyleKey,
          tokens: params.tokens,
          hasCustomPalette: Boolean(params.hasCustomPalette),
          hasPrimaryOverride: Boolean(params.hasPrimaryOverride),
        }),
        renderKitRadiusBridgeCss({
          uiStyle: effectiveStyleKey,
          tokens: params.tokens,
          radiusPreset: params.radiusPreset,
        }),
      ]
        .filter(Boolean)
        .join("\n");
  const patternCss = isCustomStyle
    ? ""
    : renderBackgroundPatternCss({
        uiStyle: effectiveStyleKey,
        patternId: activePattern.id,
        tone: patternTone,
      });
  const styleCss = buildInteractiveStyleCss(effectiveStyleKey);
  const sharedCss = params.sharedCss?.trim()
    ? sanitizeDesignCss(params.sharedCss).css
    : "";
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
  const motionProfileAttr = (() => {
    const isCalm = params.effectLevel === "calm";
    const payload = isCustomStyle
      ? JSON.stringify({
          lenis: {
            enabled: !isCalm,
            lerp: 0.1,
            duration: 1.0,
            smoothWheel: true,
          },
          gsapWords: {
            enabled: true,
            y: isCalm ? 8 : 14,
            duration: isCalm ? 0.28 : 0.45,
            stagger: 0.04,
          },
          motionCard: {
            enabled: true,
            enterY: isCalm ? 8 : 12,
            enterScale: 0.99,
            duration: isCalm ? 0.26 : 0.34,
            hoverY: isCalm ? 0 : -2,
            hoverScale: isCalm ? 1 : 1.005,
          },
        })
      : (() => {
          const mp = resolveMotionStackProfile(
            styleDef!.slug,
            params.effectLevel ?? "balanced",
          );
          return JSON.stringify({
            lenis: mp.lenis,
            gsapWords: mp.gsapWords,
            motionCard: mp.motionCard,
          });
        })();
    return ` data-vk-motion-profile="${escapeHtmlAttr(payload)}"`;
  })();

  const themeAttr = params.tokens.mode === "dark" ? ' data-theme="dark"' : "";
  const patternAttr =
    !isCustomStyle && activePattern.id !== "none"
      ? ` data-vk-pattern="${escapeHtmlAttr(activePattern.id)}" data-vk-pattern-tone="${escapeHtmlAttr(patternTone)}"`
      : "";
  const bodyClass = `${params.platform === "mobile" ? "vk-mobile" : "vk-web"} vk-style-${effectiveStyleKey}`;
  const canvasAttr = params.canvasMode ? ' data-vk-canvas-frame="true"' : "";
  const adaptedSanitizedHtml = isCustomStyle
    ? params.sanitizedHtml
    : adaptPageShellBgForPattern(params.sanitizedHtml);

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
  <style id="vk-shared">${sharedCss}</style>
</head>
<body class="${bodyClass}"${patternAttr}${motionProfileAttr}${canvasAttr}>
${kit ? kit.asset.spriteSvg : ""}
${adaptedSanitizedHtml}
${inspectorTag}
${motionTag}
</body>
</html>`;

  return { html, nonce };
}

export function renderCustomStyleReferenceHtml(params: {
  tokens: DesignTokens;
  platform: DesignPlatform;
  userBrief?: string | null;
  sharedCss?: string | null;
  language?: string;
}): string {
  const briefHtml = params.userBrief?.trim()
    ? `<p>${escapeHtmlAttr(params.userBrief.trim())}</p>`
    : "<p>Mode Bebas aktif: visual halaman mengikuti arahan teks, contoh template, dan gambar palet warna yang dilampirkan pengguna.</p>";
  const swatches = [
    ["Background", params.tokens.color.bg],
    ["Surface", params.tokens.color.surface],
    ["Text", params.tokens.color.text],
    ["Primary", params.tokens.color.primary],
    ["Accent", params.tokens.color.accent],
  ]
    .map(
      ([label, hex]) =>
        `<div class="vk-card" style="display:flex;align-items:center;gap:12px;"><span style="display:inline-block;width:28px;height:28px;border-radius:8px;border:1px solid var(--vk-color-border);background:${hex};"></span><div><strong>${label}</strong><div style="font-family:var(--vk-font-mono);font-size:12px;color:var(--vk-color-muted);">${hex}</div></div></div>`,
    )
    .join("");

  return renderFrameHtml({
    sanitizedHtml: `<main style="max-width:960px;margin:0 auto;padding:32px 20px;" class="vk-stack"><h1>Acuan Desain Mode Bebas</h1>${briefHtml}<section class="vk-grid">${swatches}</section></main>`,
    tokens: params.tokens,
    platform: params.platform,
    uiStyle: "custom",
    sharedCss: params.sharedCss,
    language: params.language,
    includeInspector: false,
  }).html;
}
