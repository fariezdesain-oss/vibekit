import { strToU8, zipSync } from "fflate";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import { generateDesignMd } from "@/design/design-md";
import { renderFrameHtml } from "@/design/render";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import type { DesignPlatform } from "@/lib/schemas/design";

export interface ExportDesignPageInput {
  key: string;
  title: string;
  route: string;
  purpose: string;
  status: string;
  version: number;
  html: string | null;
}

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildPlannedFallbackHtml(title: string, purpose: string): string {
  return `<main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(purpose)}</p></main>`;
}

export function sanitizeExportPageKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "") || "page";
}

export function renderStandalonePageHtml(params: {
  sanitizedHtml: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  uiStyle?: DesignUiStyleSlug | string | null;
  language?: string;
}): string {
  return renderFrameHtml({
    sanitizedHtml: params.sanitizedHtml,
    tokens: params.tokens,
    platform: params.platform,
    uiStyle: params.uiStyle,
    language: params.language,
    includeInspector: false,
  }).html;
}

export function buildDesignExportZip(params: {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed;
  uiStyle?: DesignUiStyleSlug | string | null;
  tokens: DesignTokens;
  pages: readonly ExportDesignPageInput[];
  designNotes?: string | null;
  language?: string;
}): Uint8Array {
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const designMd = generateDesignMd({
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation,
    uiStyle: styleDef.slug,
    tokens: params.tokens,
    pages: params.pages,
    designNotes: params.designNotes,
  });

  const manifest = {
    projectTitle: params.projectTitle,
    platform: params.platform,
    foundation: params.foundation.slug,
    uiStyle: styleDef.slug,
    uiStyleName: styleDef.name,
    exportedAt: new Date().toISOString(),
    pages: params.pages.map((p) => {
      const safeKey = sanitizeExportPageKey(p.key);
      return {
        key: p.key,
        title: p.title,
        route: p.route,
        status: p.status,
        version: p.version,
        file: `pages/${safeKey}.html`,
      };
    }),
  };

  const styleReferenceDoc = renderStyleShowcaseDocument({
    slug: styleDef.slug,
    tokens: params.tokens,
    platform: params.platform,
    language: params.language,
    interactive: false,
  });

  const files: Record<string, Uint8Array> = {
    "DESIGN.md": strToU8(designMd),
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
    "style-reference.html": strToU8(styleReferenceDoc.html),
  };

  for (const page of params.pages) {
    const safeKey = sanitizeExportPageKey(page.key);
    const sanitizedHtml =
      page.html && page.html.trim().length > 0
        ? page.html
        : buildPlannedFallbackHtml(page.title, page.purpose);
    const standalone = renderStandalonePageHtml({
      sanitizedHtml,
      tokens: params.tokens,
      platform: params.platform,
      uiStyle: styleDef.slug,
      language: params.language,
    });
    files[`pages/${safeKey}.html`] = strToU8(standalone);
  }

  return zipSync(files);
}
