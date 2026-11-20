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
    pages: params.pages.map((p) => ({
      key: p.key,
      title: p.title,
      route: p.route,
      status: p.status,
      version: p.version,
      file: `pages/${p.key}.html`,
    })),
  };

  const files: Record<string, Uint8Array> = {
    "DESIGN.md": strToU8(designMd),
    "manifest.json": strToU8(JSON.stringify(manifest, null, 2)),
  };

  for (const page of params.pages) {
    const standalone = renderStandalonePageHtml({
      sanitizedHtml:
        page.html ??
        `<main><h1>${escapeHtml(page.title)}</h1><p>${escapeHtml(page.purpose)}</p></main>`,
      tokens: params.tokens,
      platform: params.platform,
      uiStyle: styleDef.slug,
      language: params.language,
    });
    files[`pages/${page.key}.html`] = strToU8(standalone);
  }

  return zipSync(files);
}
