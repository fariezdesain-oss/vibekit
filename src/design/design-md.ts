import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderCssVariables } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";
import { getPlatformRules } from "@/mcp/designkit/instructions";

export function generateDesignMd(params: {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed;
  uiStyle?: DesignUiStyleSlug | string | null;
  tokens: DesignTokens;
  pages: ReadonlyArray<{
    key: string;
    title: string;
    route: string;
    purpose: string;
    status: string;
    version: number;
  }>;
  designNotes?: string | null;
}): string {
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
  );
  const platformRules = getPlatformRules(params.platform);

  const pageRows =
    params.pages.length > 0
      ? params.pages
          .map(
            (p) =>
              `| \`${p.key}\` | ${p.title} | \`${p.route}\` | ${p.status} (v${p.version}) | ${p.purpose} |`,
          )
          .join("\n")
      : "| _Belum ada halaman_ | - | - | - | - |";

  const sections = [
    `# DESIGN.md - ${params.projectTitle}`,
    "",
    `- **Platform:** ${params.platform.toUpperCase()}`,
    `- **Fondasi:** ${params.foundation.name} (\`${params.foundation.slug}\`, font display \`${params.foundation.fontDisplayName}\`)`,
    `- **Gaya UI/UX:** ${styleDef.number}. ${styleDef.name} (\`${styleDef.slug}\` - ${styleDef.category})`,
    `- **Mode:** ${params.tokens.mode}`,
    "",
    "## 1. Token Desain (CSS Variables)",
    "",
    "```css",
    cssVars,
    "```",
    "",
    "## 2. Paduan Fondasi & Gaya UI/UX",
    "",
    `### Aturan Fondasi (${params.foundation.name})`,
    params.foundation.rulesMd,
    "",
    `### Resep Gaya UI/UX (${styleDef.number}. ${styleDef.name})`,
    `${styleDef.summary}`,
    "",
    "**Ciri Visual Wajib:**",
    ...styleDef.visualTraits.map((t) => `- ${t}`),
    "",
    "**Contoh Resep CSS Gaya:**",
    "```css",
    styleDef.cssRecipe,
    "```",
    "",
    "**Kontrak Tombol Interaktif (Wajib):**",
    `- ${styleDef.buttonRecipe}`,
    "- Semua kontrol aksi wajib menggunakan `<button type=\"button|submit\">`, `<input type=\"submit|button\">`, atau `<a href=\"#\" data-link=\"page_key\">` dengan CSS `:hover`, `:active`, `:focus-visible`, dan `:disabled`.",
    "",
    "**Hindari (Anti-Patterns):**",
    ...styleDef.antiPatterns.map((a) => `- ${a}`),
    "",
    "## 3. Aturan Platform",
    "",
    platformRules.map((r) => `- ${r}`).join("\n"),
    "",
    "## 4. Daftar Halaman & Rute",
    "",
    "| Key | Judul | Rute | Status | Tujuan |",
    "|---|---|---|---|---|",
    pageRows,
    "",
    "## 5. Catatan Agent",
    "",
    params.designNotes?.trim()
      ? params.designNotes.trim()
      : "_Belum ada catatan tambahan dari agent._",
    "",
  ];

  return sections.join("\n");
}
