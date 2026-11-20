import { randomBytes } from "node:crypto";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { buildGoogleFontsHref, renderCssVariables } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";

export function generateFrameNonce(): string {
  return randomBytes(16).toString("base64");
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
    `${prefix}:where(button, [role='button'], input[type='submit'], input[type='button'], a.btn, a[class*='btn-'], a[class*='button']):hover:not(:disabled):not([aria-disabled='true']) { transform: var(--vk-btn-hover-transform); box-shadow: var(--vk-btn-shadow-hover); opacity: 0.94; }`,
    `${prefix}:where(a[data-vk-target], a[data-link]):hover { opacity: 0.85; }`,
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
      `${rootTarget} :where(.card, section, article, [data-vk-card='true']) { backdrop-filter: blur(14px); }`,
    );
  }

  return rules.join("\n");
}

export function renderScopedStylePreviewCss(params: {
  tokens: DesignTokens;
  platform: DesignPlatform;
  uiStyle?: DesignUiStyleSlug | string | null;
  scopeClass: string;
}): string {
  const scopeSelector = `.${params.scopeClass}`;
  const rawVars = renderCssVariables(
    params.tokens,
    params.platform,
    params.uiStyle,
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
  const scopedStyle = buildInteractiveStyleCss(params.uiStyle, scopeSelector);
  return `${scopedVars}\n${scopedBase}\n${scopedStyle}`;
}

export function renderFrameHtml(params: {
  sanitizedHtml: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  uiStyle?: DesignUiStyleSlug | string | null;
  language?: string;
  includeInspector?: boolean;
  nonce?: string;
}): { html: string; nonce: string } {
  const nonce = params.nonce ?? generateFrameNonce();
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
  );
  const styleCss = buildInteractiveStyleCss(styleDef.slug);
  const lang = params.language === "en" ? "en" : "id";
  const includeInspector = params.includeInspector ?? true;

  const csp = includeInspector
    ? `default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; script-src 'nonce-${nonce}'`
    : `default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; script-src 'none'`;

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
.vk-screen {
  min-height: 100vh;
  padding-top: var(--vk-safe-top, 0px);
  padding-bottom: var(--vk-safe-bottom, 0px);
}
`.trim();

  const inspectorTag = includeInspector
    ? `<script nonce="${nonce}" id="vk-inspector">${getFrameInspectorScript()}</script>`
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
  <style id="vk-style">${styleCss}</style>
</head>
<body class="${bodyClass}">
${params.sanitizedHtml}
${inspectorTag}
</body>
</html>`;

  return { html, nonce };
}
