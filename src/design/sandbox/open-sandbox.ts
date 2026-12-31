import { transform } from "sucrase";
import { resolveVkAssetUrisInHtml } from "@/core/design-media";
import type { DesignTokens } from "@/design/foundations/catalog";
import { getFrameInspectorScript } from "@/design/inspector-script";
import {
  escapeInlineScriptCode,
  resolveSafeFrameNonce,
} from "@/design/render";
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
  react: "19.0.0",
  "react-dom": "19.0.0",
  "lucide-react": "0.469.0",
};

const SAFE_PACKAGE_NAME_RE =
  /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const SAFE_PACKAGE_VERSION_RE = /^[0-9A-Za-z.^~-]{1,32}$/;
const DISALLOWED_PACKAGE_VERSION_RE = /^(\*|latest)$/i;
const FORBIDDEN_DEP_KEYS = new Set(["__proto__", "constructor", "prototype"]);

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

  if (/<\/script/i.test(rawCode)) {
    return {
      ok: false,
      message: "Tag penutup </script literal tidak diizinkan.",
    };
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
    const codeWithoutComments = maskCommentsAndStrings(result.code, {
      keepStrings: true,
    });
    const externalUrlMatches = codeWithoutComments.matchAll(
      /(?:import\s+[^'"]*?from\s*|import\s+|import\s*\(\s*|fetch\s*\(\s*)['"`](https?:\/\/[^'"`\s)]+|\/\/[^'"`\s)]+)['"`]/gi,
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
    const maskedCompiled = maskCommentsAndStrings(result.code);
    for (const rule of FORBIDDEN_SANDBOX_PATTERNS) {
      if (rule.re.test(maskedCompiled)) {
        return { ok: false, message: rule.reason };
      }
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
  let hasExplicitReact = false;
  let hasExplicitReactDom = false;
  for (const [rawPkg, rawVer] of Object.entries(deps)) {
    const pkg = rawPkg.trim();
    const ver = rawVer.trim();
    if (
      pkg.length > 100 ||
      pkg.includes("..") ||
      ver.includes("..") ||
      FORBIDDEN_DEP_KEYS.has(pkg) ||
      DISALLOWED_PACKAGE_VERSION_RE.test(ver) ||
      !SAFE_PACKAGE_NAME_RE.test(pkg) ||
      !SAFE_PACKAGE_VERSION_RE.test(ver)
    ) {
      continue;
    }
    merged[pkg] = ver;
    if (pkg === "react") hasExplicitReact = true;
    if (pkg === "react-dom") hasExplicitReactDom = true;
  }
  if (hasExplicitReact && !hasExplicitReactDom) {
    merged["react-dom"] = merged.react!;
  } else if (hasExplicitReactDom && !hasExplicitReact) {
    merged.react = merged["react-dom"]!;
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
    "react-dom/": `https://esm.sh/react-dom@${reactDomVer}/`,
    "react-dom/client": `https://esm.sh/react-dom@${reactDomVer}/client?deps=react@${reactVer}`,
  };

  for (const [pkg, ver] of Object.entries(resolved)) {
    if (pkg === "react" || pkg === "react-dom") continue;
    const isReactEcosystem =
      pkg.includes("react") ||
      pkg === "recharts" ||
      pkg === "framer-motion" ||
      pkg === "motion";
    const threeDep =
      pkg.startsWith("@react-three/") && resolved.three
        ? `,three@${resolved.three}`
        : "";
    const depSuffix = isReactEcosystem
      ? `?deps=react@${reactVer},react-dom@${reactDomVer}${threeDep}`
      : "";
    imports[pkg] = `https://esm.sh/${pkg}@${ver}${depSuffix}`;
    imports[`${pkg}/`] = `https://esm.sh/${pkg}@${ver}/`;
    if (pkg === "motion") {
      imports["motion/react"] = `https://esm.sh/motion@${ver}/react${depSuffix}`;
    }
    if (pkg === "three") {
      imports["three/addons/"] = `https://esm.sh/three@${ver}/examples/jsm/`;
    }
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

const REGEX_PREFIX_KEYWORDS = new Set([
  "return",
  "throw",
  "case",
  "delete",
  "void",
  "typeof",
  "in",
  "instanceof",
  "of",
  "await",
  "yield",
  "new",
  "else",
  "do",
  "export",
  "default",
]);

function maskCommentsAndStrings(
  code: string,
  options?: { keepStrings?: boolean },
): string {
  const keepStrings = options?.keepStrings ?? false;
  const out: string[] = [];
  const templateBraceDepths: number[] = [];
  let inTemplateText = false;
  let canStartRegex = true;
  let i = 0;

  const consumeTemplateBody = () => {
    while (i < code.length) {
      const c = code[i]!;
      if (c === "\\") {
        out.push(keepStrings ? c : " ");
        if (i + 1 < code.length) {
          out.push(
            keepStrings ? code[i + 1]! : code[i + 1] === "\n" ? "\n" : " ",
          );
          i += 2;
        } else {
          i += 1;
        }
        continue;
      }
      if (c === "$" && code[i + 1] === "{") {
        out.push(keepStrings ? "$" : " ", keepStrings ? "{" : " ");
        i += 2;
        inTemplateText = false;
        templateBraceDepths.push(0);
        canStartRegex = true;
        return;
      }
      out.push(keepStrings ? c : c === "\n" ? "\n" : " ");
      i += 1;
      if (c === "`") {
        inTemplateText = false;
        canStartRegex = false;
        return;
      }
    }
  };

  while (i < code.length) {
    if (inTemplateText) {
      consumeTemplateBody();
      continue;
    }

    const ch = code[i]!;
    const next = code[i + 1];

    if (ch === "/" && next === "/") {
      out.push(" ", " ");
      i += 2;
      while (i < code.length && code[i] !== "\n") {
        out.push(" ");
        i += 1;
      }
      continue;
    }

    if (ch === "/" && next === "*") {
      out.push(" ", " ");
      i += 2;
      while (i < code.length) {
        if (code[i] === "*" && code[i + 1] === "/") {
          out.push(" ", " ");
          i += 2;
          break;
        }
        out.push(code[i] === "\n" ? "\n" : " ");
        i += 1;
      }
      continue;
    }

    if (ch === "'" || ch === '"') {
      const quote = ch;
      out.push(keepStrings ? ch : " ");
      i += 1;
      while (i < code.length) {
        const c = code[i]!;
        if (c === "\\") {
          out.push(keepStrings ? c : " ");
          if (i + 1 < code.length) {
            out.push(
              keepStrings ? code[i + 1]! : code[i + 1] === "\n" ? "\n" : " ",
            );
            i += 2;
          } else {
            i += 1;
          }
          continue;
        }
        out.push(keepStrings ? c : c === "\n" ? "\n" : " ");
        i += 1;
        if (c === quote) break;
      }
      canStartRegex = false;
      continue;
    }

    if (ch === "`") {
      out.push(keepStrings ? ch : " ");
      i += 1;
      inTemplateText = true;
      consumeTemplateBody();
      continue;
    }

    if (canStartRegex && ch === "/") {
      out.push(" ");
      i += 1;
      let inCharClass = false;
      while (i < code.length) {
        const c = code[i]!;
        if (c === "\\") {
          out.push(" ");
          if (i + 1 < code.length) {
            out.push(code[i + 1] === "\n" ? "\n" : " ");
            i += 2;
          } else {
            i += 1;
          }
          continue;
        }
        if (c === "[" && !inCharClass) {
          inCharClass = true;
        } else if (c === "]" && inCharClass) {
          inCharClass = false;
        }
        out.push(c === "\n" ? "\n" : " ");
        i += 1;
        if (c === "/" && !inCharClass) {
          while (i < code.length && /[A-Za-z]/.test(code[i]!)) {
            out.push(" ");
            i += 1;
          }
          break;
        }
        if (c === "\n") break;
      }
      canStartRegex = false;
      continue;
    }

    if (ch === "{" && templateBraceDepths.length > 0) {
      templateBraceDepths[templateBraceDepths.length - 1]! += 1;
      out.push(ch);
      i += 1;
      canStartRegex = true;
      continue;
    }

    if (ch === "}" && templateBraceDepths.length > 0) {
      const top = templateBraceDepths[templateBraceDepths.length - 1]!;
      if (top === 0) {
        templateBraceDepths.pop();
        out.push(keepStrings ? ch : " ");
        i += 1;
        inTemplateText = true;
        consumeTemplateBody();
        continue;
      }
      templateBraceDepths[templateBraceDepths.length - 1] = top - 1;
      out.push(ch);
      i += 1;
      canStartRegex = true;
      continue;
    }

    if (/[A-Za-z_$]/.test(ch)) {
      const start = i;
      while (i < code.length && /[A-Za-z0-9_$]/.test(code[i]!)) {
        out.push(code[i]!);
        i += 1;
      }
      const word = code.slice(start, i);
      canStartRegex = REGEX_PREFIX_KEYWORDS.has(word);
      continue;
    }

    if (/[0-9]/.test(ch)) {
      while (i < code.length && /[0-9A-Za-z_.xobn]/.test(code[i]!)) {
        out.push(code[i]!);
        i += 1;
      }
      canStartRegex = false;
      continue;
    }

    out.push(ch);
    i += 1;
    if (ch === ")" || ch === "]") {
      canStartRegex = false;
    } else if (!/\s/.test(ch)) {
      canStartRegex = true;
    }
  }

  return out.join("");
}

function stripNamedModuleExports(compiledJs: string): string {
  const masked = maskCommentsAndStrings(compiledJs);
  const re =
    /^[ \t]*export[ \t]+(?=(?:const|let|var|async[ \t]+function|function|class)\b)/gm;
  let result = "";
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(masked)) !== null) {
    const lineStart = match.index;
    const exportOffset = match[0].indexOf("export");
    const cutStart = lineStart + exportOffset;
    const cutEnd = lineStart + match[0].length;
    result += compiledJs.slice(lastIdx, cutStart);
    lastIdx = cutEnd;
  }
  result += compiledJs.slice(lastIdx);
  return result;
}

function rewriteSandboxDefaultExport(compiledJs: string): string {
  const masked = maskCommentsAndStrings(compiledJs);
  const namedFnMatch =
    /\bexport\s+default\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(
      masked,
    );
  if (namedFnMatch && namedFnMatch.index !== undefined) {
    const fnName = namedFnMatch[1]!;
    const idx = namedFnMatch.index;
    const endIdx = idx + namedFnMatch[0].length;
    const prefixMatch = /\bexport\s+default\s+/.exec(masked.slice(idx, endIdx));
    const cutEnd = prefixMatch ? idx + prefixMatch[0].length : idx;
    const stripped = `${compiledJs.slice(0, idx)}${compiledJs.slice(cutEnd)}`;
    return `${stripped}\nconst __VK_SANDBOX_APP__ = ${fnName};`;
  }

  const namedClassMatch =
    /\bexport\s+default\s+class\s+(?!extends\b)([A-Za-z_$][\w$]*)\b/.exec(
      masked,
    );
  if (namedClassMatch && namedClassMatch.index !== undefined) {
    const className = namedClassMatch[1]!;
    const idx = namedClassMatch.index;
    const endIdx = idx + namedClassMatch[0].length;
    const prefixMatch = /\bexport\s+default\s+/.exec(masked.slice(idx, endIdx));
    const cutEnd = prefixMatch ? idx + prefixMatch[0].length : idx;
    const stripped = `${compiledJs.slice(0, idx)}${compiledJs.slice(cutEnd)}`;
    return `${stripped}\nconst __VK_SANDBOX_APP__ = ${className};`;
  }

  const aliasMatch =
    /\bexport\s*\{([^}]*\b([A-Za-z_$][\w$]*)\s+as\s+default\b[^}]*)\}\s*;?/.exec(
      masked,
    );
  if (aliasMatch && aliasMatch.index !== undefined) {
    const targetName = aliasMatch[2]!;
    const idx = aliasMatch.index;
    const endIdx = idx + aliasMatch[0].length;
    const stripped = `${compiledJs.slice(0, idx)}${compiledJs.slice(endIdx)}`;
    return `${stripped}\nconst __VK_SANDBOX_APP__ = ${targetName};`;
  }

  const exprMatch = /\bexport\s+default\s+/.exec(masked);
  if (exprMatch && exprMatch.index !== undefined) {
    const idx = exprMatch.index;
    const endIdx = idx + exprMatch[0].length;
    return `${compiledJs.slice(0, idx)}const __VK_SANDBOX_APP__ = ${compiledJs.slice(endIdx)}`;
  }

  return `${compiledJs}\nconst __VK_SANDBOX_APP__ = typeof App !== "undefined" ? App : null;`;
}

function buildSandboxMountCode(compiledJs: string): string {
  const preparedCode = stripNamedModuleExports(
    rewriteSandboxDefaultExport(compiledJs),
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
  const nonce = resolveSafeFrameNonce(params.nonce);
  const lang = params.language === "en" ? "en" : "id";
  const cssVars = renderCssVariables(params.tokens, params.platform, "custom");
  const fontsHref = buildGoogleFontsHref(params.tokens);
  const rawSharedCss = params.sharedCss?.trim()
    ? sanitizeDesignCss(params.sharedCss).css
    : "";
  const sharedCss = params.mediaAssets
    ? resolveVkAssetUrisInHtml(rawSharedCss, params.mediaAssets)
    : rawSharedCss;
  const mountCodeRaw = buildSandboxMountCode(params.compiledJs);
  const mountCodeResolved = params.mediaAssets
    ? resolveVkAssetUrisInHtml(mountCodeRaw, params.mediaAssets)
    : mountCodeRaw;
  const importMapJson = JSON.stringify(
    buildOpenSandboxImportMap(params.sandboxDependencies),
  ).replace(/</g, "\\u003c");
  const mountModuleCode = escapeInlineScriptCode(mountCodeResolved);

  const csp = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "style-src 'unsafe-inline' https://fonts.googleapis.com",
    "font-src https://fonts.gstatic.com",
    "img-src data: blob:",
    "connect-src https://esm.sh https://cdn.jsdelivr.net data: blob:",
    `script-src 'nonce-${nonce}' https://esm.sh https://cdn.jsdelivr.net`,
  ].join("; ");

  const inspectorTag =
    (params.includeInspector ?? true)
      ? `<script nonce="${nonce}">${escapeInlineScriptCode(getFrameInspectorScript())}</script>`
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
