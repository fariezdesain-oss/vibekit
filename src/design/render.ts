import { randomBytes } from "node:crypto";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import { buildGoogleFontsHref, renderCssVariables } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";

export function generateFrameNonce(): string {
  return randomBytes(16).toString("base64");
}

export function renderFrameHtml(params: {
  sanitizedHtml: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  language?: string;
  includeInspector?: boolean;
  nonce?: string;
}): { html: string; nonce: string } {
  const nonce = params.nonce ?? generateFrameNonce();
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const cssVars = renderCssVariables(params.tokens, params.platform);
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
  background: var(--vk-color-bg);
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

  const html = `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <link href="${fontsHref}" rel="stylesheet">
  <style id="vk-tokens">${cssVars}</style>
  <style id="vk-base">${baseCss}</style>
</head>
<body class="${params.platform === "mobile" ? "vk-mobile" : "vk-web"}">
${params.sanitizedHtml}
${inspectorTag}
</body>
</html>`;

  return { html, nonce };
}

