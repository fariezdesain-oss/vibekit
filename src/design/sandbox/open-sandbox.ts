import { transform } from "sucrase";
import { resolveVkAssetUrisInHtml } from "@/core/design-media";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import { generateFrameNonce } from "@/design/render";
import { sanitizeDesignCss } from "@/design/sanitize";
import { buildGoogleFontsHref, renderCssVariables } from "@/design/tokens";
import {
  MAX_SANDBOX_CODE_CHARS,
  type DesignPlatform,
} from "@/lib/schemas/design";

export const TRUSTED_SANDBOX_CDN_HOSTS = new Set([
  "esm.sh",
  "cdn.jsdelivr.net",
]);

export const DEFAULT_SANDBOX_DEPENDENCIES: Readonly<Record<string, string>> = {
  react: "19",
  "react-dom": "19",
  "lucide-react": "0.469.0",
};

const SAFE_PACKAGE_NAME_RE = /^(@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i;
const SAFE_PACKAGE_VERSION_RE = /^[a-z0-9._^~-]+$/i;

const FORBIDDEN_SANDBOX_PATTERNS: ReadonlyArray<{
  re: RegExp;
  reason: string;
}> = [
  { re: /\bdocument\s*\.\s*cookie\b/i, reason: "document.cookie dilarang di Open Sandbox." },
  { re: /\bwindow\s*\.\s*top\b/i, reason: "window.top dilarang di Open Sandbox." },
  {
    re: /\b(window|globalThis)\s*\.\s*parent\s*\.\s*document\b/i,
    reason: "Akses parent.document dilarang di Open Sandbox.",
  },
  { re: /\blocalStorage\b/i, reason: "localStorage dilarang di Open Sandbox." },
  { re: /\bsessionStorage\b/i, reason: "sessionStorage dilarang di Open Sandbox." },
  { re: /\bindexedDB\b/i, reason: "indexedDB dilarang di Open Sandbox." },
  { re: /\beval\s*\(/i, reason: "eval() dilarang di Open Sandbox." },
  { re: /\bnew\s+Function\b/i, reason: "new Function() dilarang di Open Sandbox." },
  { re: /\bimportScripts\b/i, reason: "importScripts() dilarang di Open Sandbox." },
  { re: /<\/script/i, reason: "Tag penutup </script literal tidak diizinkan." },
];

function isTrustedSandboxCdnUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return (
      parsed.protocol === "https:" &&
      TRUSTED_SANDBOX_CDN_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}

export function validateAndCompileOpenSandboxCode(rawCode: string):
  | { ok: true; compiledJs: string }
  | { ok: false; message: string } {
  const trimmed = rawCode.trim();
  if (trimmed.length < 20) {
    return {
      ok: false,
      message: "Kode sandbox minimal 20 karakter.",
    };
  }
  if (rawCode.length > MAX_SANDBOX_CODE_CHARS) {
    return {
      ok: false,
      message: `Kode sandbox melebihi batas maksimal ${MAX_SANDBOX_CODE_CHARS} karakter.`,
    };
  }

  for (const rule of FORBIDDEN_SANDBOX_PATTERNS) {
    if (rule.re.test(rawCode)) {
      return { ok: false, message: rule.reason };
    }
  }

  const externalUrlMatches = rawCode.matchAll(
    /(?:import\s+[^'"]*?from\s*|import\s*\(\s*|fetch\s*\(\s*)['"`](https?:\/\/[^'"`\s)]+|\/\/[^'"`\s)]+)['"`]/gi,
  );
  for (const match of externalUrlMatches) {
    const targetUrl = match[1] ?? "";
    const normalizedUrl = targetUrl.startsWith("//")
      ? `https:${targetUrl}`
      : targetUrl;
    if (!isTrustedSandboxCdnUrl(normalizedUrl)) {
      return {
        ok: false,
        message: `URL eksternal tidak diizinkan (${targetUrl}). Open Sandbox hanya mengizinkan CDN esm.sh dan cdn.jsdelivr.net.`,
      };
    }
  }

  try {
    const result = transform(rawCode, {
      transforms: ["typescript", "jsx"],
      jsxRuntime: "automatic",
      production: true,
    });
    if (/<\/script/i.test(result.code)) {
      return {
        ok: false,
        message: "Output kompilasi mengandung urutan </script tidak aman.",
      };
    }
    return { ok: true, compiledJs: result.code };
  } catch (err) {
    return {
      ok: false,
      message: `Gagal mengompilasi TSX Open Sandbox: ${err instanceof Error ? err.message : "Syntax error"}`,
    };
  }
}

export function normalizeSandboxDependencies(
  deps?: Readonly<Record<string, string>> | null,
): Record<string, string> {
  const merged: Record<string, string> = { ...DEFAULT_SANDBOX_DEPENDENCIES };
  if (!deps) return merged;
  for (const [rawPkg, rawVer] of Object.entries(deps)) {
    const pkg = rawPkg.trim();
    const ver = rawVer.trim();
    if (!SAFE_PACKAGE_NAME_RE.test(pkg) || !SAFE_PACKAGE_VERSION_RE.test(ver)) {
      continue;
    }
    merged[pkg] = ver;
  }
  return merged;
}

export function buildOpenSandboxImportMap(
  deps?: Readonly<Record<string, string>> | null,
): { imports: Record<string, string> } {
  const resolved = normalizeSandboxDependencies(deps);
  const reactVer = resolved.react ?? DEFAULT_SANDBOX_DEPENDENCIES.react!;
  const reactDomVer =
    resolved["react-dom"] ?? DEFAULT_SANDBOX_DEPENDENCIES["react-dom"]!;

  const imports: Record<string, string> = {
    react: `https://esm.sh/react@${reactVer}`,
    "react/": `https://esm.sh/react@${reactVer}/`,
    "react/jsx-runtime": `https://esm.sh/react@${reactVer}/jsx-runtime`,
    "react/jsx-dev-runtime": `https://esm.sh/react@${reactVer}/jsx-dev-runtime`,
    "react-dom": `https://esm.sh/react-dom@${reactDomVer}?deps=react@${reactVer}`,
    "react-dom/": `https://esm.sh/react-dom@${reactDomVer}/?deps=react@${reactVer}`,
    "react-dom/client": `https://esm.sh/react-dom@${reactDomVer}/client?deps=react@${reactVer}`,
  };

  for (const [pkg, ver] of Object.entries(resolved)) {
    if (pkg === "react" || pkg === "react-dom") continue;
    const isReactEcosystem =
      pkg.includes("react") ||
      pkg === "recharts" ||
      pkg === "framer-motion" ||
      pkg === "motion";
    const depSuffix = isReactEcosystem ? `?deps=react@${reactVer}` : "";
    imports[pkg] = `https://esm.sh/${pkg}@${ver}${depSuffix}`;
    imports[`${pkg}/`] = `https://esm.sh/${pkg}@${ver}/`;
  }

  return { imports };
}

function escapeHtmlAttr(val: string): string {
  return val
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function rewriteSandboxDefaultExport(compiledJs: string): string {
  const namedFnMatch =
    /\bexport\s+default\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(
      compiledJs,
    );
  if (namedFnMatch) {
    const fnName = namedFnMatch[1]!;
    const stripped = compiledJs.replace(
      /\bexport\s+default\s+((?:async\s+)?function\s+)/,
      "$1",
    );
    return `${stripped}\nconst __VK_SANDBOX_APP__ = ${fnName};`;
  }

  const namedClassMatch = /\bexport\s+default\s+class\s+([A-Za-z_$][\w$]*)\b/.exec(
    compiledJs,
  );
  if (namedClassMatch) {
    const className = namedClassMatch[1]!;
    const stripped = compiledJs.replace(/\bexport\s+default\s+class\s+/, "class ");
    return `${stripped}\nconst __VK_SANDBOX_APP__ = ${className};`;
  }

  if (/\bexport\s+default\s+/.test(compiledJs)) {
    return compiledJs.replace(
      /\bexport\s+default\s+/,
      "const __VK_SANDBOX_APP__ = ",
    );
  }

  return `${compiledJs}\nconst __VK_SANDBOX_APP__ = typeof App !== "undefined" ? App : null;`;
}

function buildSandboxMountCode(compiledJs: string): string {
  const preparedCode = rewriteSandboxDefaultExport(
    compiledJs.replace(/^\s*export\s+(?=(?:const|let|var|function|class)\b)/gm, ""),
  );

  return `import * as __VkReact from "react";
import { createRoot as __vkCreateRoot } from "react-dom/client";
${preparedCode}

class __VkSandboxErrorBoundary extends __VkReact.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return __VkReact.createElement(
        "div",
        {
          role: "alert",
          style: {
            margin: "24px",
            padding: "16px",
            borderRadius: "10px",
            border: "1px solid var(--vk-color-danger)",
            background: "var(--vk-color-surface)",
            color: "var(--vk-color-text)",
            fontFamily: "var(--vk-font-mono)",
            fontSize: "13px",
          },
        },
        "Open Sandbox runtime error: " + String(this.state.error && this.state.error.message ? this.state.error.message : this.state.error),
      );
    }
    return this.props.children;
  }
}

const __vkMountNode = document.getElementById("vk-sandbox-root");
if (__vkMountNode && __VK_SANDBOX_APP__) {
  __vkCreateRoot(__vkMountNode).render(
    __VkReact.createElement(
      __VkSandboxErrorBoundary,
      null,
      __VkReact.createElement(__VK_SANDBOX_APP__),
    ),
  );
} else if (__vkMountNode) {
  __vkMountNode.textContent = "Open Sandbox: export default component tidak ditemukan.";
}`;
}

export function renderOpenSandboxFrameHtml(params: {
  compiledJs: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  sharedCss?: string | null;
  sandboxDependencies?: Readonly<Record<string, string>> | null;
  mediaAssets?: Readonly<Record<string, string>>;
  language?: string;
  includeInspector?: boolean;
  nonce?: string;
}): { html: string; nonce: string } {
  const nonce = params.nonce ?? generateFrameNonce();
  const lang = params.language === "en" ? "en" : "id";
  const cssVars = renderCssVariables(params.tokens, params.platform, "custom");
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const rawSharedCss = params.sharedCss?.trim()
    ? sanitizeDesignCss(params.sharedCss).css
    : "";
  const sharedCss = params.mediaAssets
    ? resolveVkAssetUrisInHtml(rawSharedCss, params.mediaAssets)
    : rawSharedCss;
  const resolvedJs = params.mediaAssets
    ? resolveVkAssetUrisInHtml(params.compiledJs, params.mediaAssets)
    : params.compiledJs;
  const importMapJson = JSON.stringify(
    buildOpenSandboxImportMap(params.sandboxDependencies),
  ).replace(/<\/script/gi, "<\\/script");
  const mountModuleCode = buildSandboxMountCode(resolvedJs);

  const csp = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src data: blob:",
    "connect-src https://esm.sh https://cdn.jsdelivr.net",
    `script-src 'nonce-${nonce}' https://esm.sh https://cdn.jsdelivr.net`,
  ].join("; ");

  const inspectorTag =
    (params.includeInspector ?? true)
      ? `<script nonce="${nonce}">${getFrameInspectorScript()}</script>`
      : "";
  const themeAttr = params.tokens.mode === "dark" ? ' data-theme="dark"' : "";
  const bodyClass = `${params.platform === "mobile" ? "vk-mobile" : "vk-web"} vk-style-custom`;
  const baseCss = `
*, *::before, *::after { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  min-height: 100%;
  background-color: var(--vk-color-bg);
  color: var(--vk-color-text);
  font-family: var(--vk-font-body);
}
#vk-sandbox-root { min-height: 100%; }
`;

  const html = `<!doctype html>
<html lang="${lang}"${themeAttr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${escapeHtmlAttr(csp)}">
  <link href="${fontsHref}" rel="stylesheet">
  <style id="vk-tokens">${cssVars}</style>
  <style id="vk-base">${baseCss}</style>
  <style id="vk-shared">${sharedCss}</style>
  <script type="importmap" nonce="${nonce}">${importMapJson}</script>
</head>
<body class="${bodyClass}" data-vk-sandbox-mode="open_sandbox">
  <div id="vk-sandbox-root"></div>
  ${inspectorTag}
  <script type="module" nonce="${nonce}">${mountModuleCode}</script>
</body>
</html>`;

  return { html, nonce };
}
