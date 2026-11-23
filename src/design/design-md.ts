import type {
  DesignReferenceKind,
} from "@/core/design-references";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { buildStyleKitMarkdownSection } from "@/design/styles/kit/contract";
import { renderCssVariables } from "@/design/tokens";
import type { DesignEffectLevel, DesignPlatform } from "@/lib/schemas/design";
import { getPlatformRules } from "@/mcp/designkit/instructions";

function escapeMdCell(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/\r?\n/g, " ")
    .replaceAll("|", "\\|")
    .trim();
}

export function generateDesignMd(params: {
  projectTitle: string;
  platform: DesignPlatform;
  foundation: DesignFoundationSeed;
  uiStyle?: DesignUiStyleSlug | string | null;
  effectLevel?: DesignEffectLevel | null;
  tokens: DesignTokens;
  pages: ReadonlyArray<{
    key: string;
    title: string;
    route: string;
    purpose: string;
    status: string;
    version: number;
  }>;
  userBrief?: string | null;
  references?: ReadonlyArray<{
    filename: string;
    kind: DesignReferenceKind;
    mimeType: string;
    sizeBytes: number;
  }>;
  designNotes?: string | null;
}): string {
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const effectLevel = params.effectLevel ?? "balanced";
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
    effectLevel,
  );
  const platformRules = getPlatformRules(params.platform);

  const pageRows =
    params.pages.length > 0
      ? params.pages
          .map(
            (p) =>
              `| \`${escapeMdCell(p.key)}\` | ${escapeMdCell(p.title)} | \`${escapeMdCell(p.route)}\` | ${escapeMdCell(p.status)} (v${p.version}) | ${escapeMdCell(p.purpose)} |`,
          )
          .join("\n")
      : "| _Belum ada halaman_ | - | - | - | - |";

  const briefLines: string[] = [];
  if (params.userBrief?.trim() || (params.references && params.references.length > 0)) {
    briefLines.push("", "## 5. Arahan Desain & Referensi Pengguna", "");
    if (params.userBrief?.trim()) {
      briefLines.push("**Arahan Pengguna:**", "", params.userBrief.trim(), "");
    }
    if (params.references && params.references.length > 0) {
      briefLines.push("**Lampiran Referensi:**", "");
      for (const ref of params.references) {
        briefLines.push(
          `- \`${escapeMdCell(ref.filename)}\` (${ref.kind}, \`${escapeMdCell(ref.mimeType)}\`, ${ref.sizeBytes} bytes)`,
        );
      }
      briefLines.push("");
    }
  }

  const notesSectionNumber = briefLines.length > 0 ? 6 : 5;

  const sections = [
    `# DESIGN.md - ${escapeMdCell(params.projectTitle)}`,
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
    buildStyleKitMarkdownSection(styleDef.slug, effectLevel),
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
    ...briefLines,
    "",
    `## ${notesSectionNumber}. Catatan Agent`,
    "",
    params.designNotes?.trim()
      ? params.designNotes.trim()
      : "_Belum ada catatan tambahan dari agent._",
    "",
  ];

  return sections.join("\n");
}
