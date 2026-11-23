import * as csstree from "css-tree";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderBaseKitCss } from "@/design/styles/kit/base";
import { renderDropdownKitCss } from "@/design/styles/kit/dropdown-dna";
import { renderMotionKitCss } from "@/design/styles/kit/motion";
import { resolveMotionStackProfile } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderSidebarHoverKitCss } from "@/design/styles/kit/sidebar-hover-dna";
import { buildGoogleFontsHref, renderCssVariables } from "@/design/tokens";
import type { DesignEffectLevel, DesignPlatform } from "@/lib/schemas/design";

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

export function renderKitCss(
  slug: string | null | undefined,
  platform: DesignPlatform,
): string {
  const styleDef = resolveDesignUiStyleBySlug(slug);
  const kit = resolveStyleKit(styleDef.slug);
  const parts = [
    renderBaseKitCss(platform),
    renderMotionKitCss(kit.motion, kit.dials.motion),
    renderDropdownKitCss(kit.dna.controls.dropdown, kit.motion, styleDef.slug),
    renderSidebarHoverKitCss(
      kit.dna.controls.sidebarHover,
      kit.motion,
      styleDef.slug,
    ),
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

        csstree.walk(sel, (inner, item, list) => {
          if (!list || !item) return;
          const isBodyType =
            inner.type === "TypeSelector" &&
            inner.name.toLowerCase() === "body";
          const isRootPseudo =
            inner.type === "PseudoClassSelector" &&
            inner.name.toLowerCase() === "root";
          if (isBodyType || isRootPseudo) {
            hasRootOrBody = true;
            const clonedScope = csstree.clone(scopeAst) as csstree.Selector;
            list.replace(item, clonedScope.children);
          }
        });

        if (!hasRootOrBody) {
          const clonedScope = csstree.clone(scopeAst) as csstree.Selector;
          sel.children.prependData({ type: "Combinator", name: " " });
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

  const rules = [
    `${prefix}:where(h1, h2, h3, h4) { font-family: var(--vk-font-display); }`,
    `${prefix}:where(button, [role='button'], input[type='submit'], input[type='button'], a.btn, a[class*='btn-'], a[class*='button']) { cursor: pointer; border-radius: var(--vk-btn-radius); border: var(--vk-btn-border); box-shadow: var(--vk-btn-shadow); transition: transform 140ms ease, box-shadow 140ms ease, background-color 140ms ease, border-color 140ms ease, opacity 140ms ease; }`,
    `${prefix}:where(a[data-vk-target], a[data-link]) { cursor: pointer; transition: color 140ms ease, opacity 140ms ease, transform 140ms ease; }`,
    `@media (hover: hover) and (pointer: fine) { ${prefix}:where(button, [role='button'], input[type='submit'], input[type='button'], a.btn, a[class*='btn-'], a[class*='button']):hover:not(:disabled):not([aria-disabled='true']) { transform: var(--vk-btn-hover-transform); box-shadow: var(--vk-btn-shadow-hover); opacity: 0.94; } ${prefix}:where(a[data-vk-target], a[data-link]):hover { opacity: 0.85; } }`,
    `${prefix}:where(button, [role='button'], input[type='submit'], input[type='button'], a[data-vk-target], a[data-link]):active:not(:disabled):not([aria-disabled='true']), ${prefix}:where(button, [role='button']).vk-btn-pressed { transform: var(--vk-btn-active-transform); }`,
    `${prefix}:where(button, [role='button'], input[type='submit'], input[type='button'], a):focus-visible { outline: 2px solid var(--vk-color-accent); outline-offset: 2px; }`,
    `${prefix}:where(button, input[type='submit'], input[type='button']):disabled, ${prefix}:where([role='button'])[aria-disabled='true'] { opacity: 0.55; cursor: not-allowed; transform: none; }`,
    `${prefix}:where(.card, [data-vk-card='true']) { border: var(--vk-card-border); box-shadow: var(--vk-card-shadow); border-radius: var(--vk-radius-md); }`,
  ];

  if (mod.surfaceTintCss) {
    rules.push(`${rootTarget} { ${mod.surfaceTintCss} }`);
  }

  if (
    styleDef.slug === "glassmorphism" ||
    styleDef.slug === "liquid-glass" ||
    styleDef.slug === "spatial-ui"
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
  scopeClass: string;
}): string {
  const scopeSelector = `.${params.scopeClass}`;
  const rawVars = renderCssVariables(
    params.tokens,
    params.platform,
    params.uiStyle,
    params.effectLevel,
  );
  const scopedVars = rawVars.replace(/^:root\s*\{/, `${scopeSelector} {`);
  const scopedBase = `
${scopeSelector} {
  background-color: var(--vk-color-bg);
  color: var(--vk-color-text);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  line-height: 1.5;
}`.trim();
  const scopedKit = scopeCssToSelector(
    renderKitCss(params.uiStyle, params.platform),
    scopeSelector,
  );
  const scopedStyle = buildInteractiveStyleCss(params.uiStyle, scopeSelector);
  return `${scopedVars}\n${scopedBase}\n${scopedKit}\n${scopedStyle}`;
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
  language?: string;
  includeInspector?: boolean;
  motionRuntimeCode?: string | null;
  nonce?: string;
}): { html: string; nonce: string } {
  const nonce = params.nonce ?? generateFrameNonce();
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
    params.effectLevel,
  );
  const kitCss = renderKitCss(styleDef.slug, params.platform);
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

  const bodyClass = `${params.platform === "mobile" ? "vk-mobile" : "vk-web"} vk-style-${styleDef.slug}`;

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <link href="${fontsHref}" rel="stylesheet">
  <style id="vk-tokens">${cssVars}</style>
  <style id="vk-base">${baseCss}</style>
  <style id="vk-kit">${kitCss}</style>
  <style id="vk-style">${styleCss}</style>
</head>
<body class="${bodyClass}"${motionProfileAttr}>
${params.sanitizedHtml}
${inspectorTag}
${motionTag}
</body>
</html>`;

  return { html, nonce };
}
