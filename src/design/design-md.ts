import type {
  DesignReferenceKind,
} from "@/core/design-references";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  resolveEffectivePagePattern,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { buildStyleKitMarkdownSection } from "@/design/styles/kit/contract";
import { renderCssVariables } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPagePatternEntry,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";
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
  foundation: DesignFoundationSeed | null | undefined;
  uiStyle?: DesignUiStyleSlug | string | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  backgroundPatternCombo?: readonly DesignPagePatternEntry[] | null;
  pageBackgroundPatterns?: Readonly<Record<string, DesignPagePatternEntry>> | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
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
  const activePattern = resolveDesignUiStylePattern(
    styleDef.slug,
    params.backgroundPattern,
  );
  const defaultPatternTone: DesignBackgroundPatternTone =
    params.backgroundPatternTone === "colored" ? "colored" : "neutral";
  const tokensOverrideForPattern = {
    backgroundPattern: activePattern.id,
    backgroundPatternTone: defaultPatternTone,
    ...(params.backgroundPatternCombo?.length
      ? { backgroundPatternCombo: [...params.backgroundPatternCombo] }
      : {}),
    ...(params.pageBackgroundPatterns
      ? { pageBackgroundPatterns: { ...params.pageBackgroundPatterns } }
      : {}),
  };
  const effectLevel = params.effectLevel ?? "balanced";
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
    effectLevel,
    params.radiusPreset,
  );
  const platformRules = getPlatformRules(params.platform);

  const pageRows =
    params.pages.length > 0
      ? params.pages
          .map((p) => {
            const pagePat = resolveEffectivePagePattern({
              uiStyle: styleDef.slug,
              tokensOverride: tokensOverrideForPattern,
              pageKey: p.key,
            });
            const patCell = `${escapeMdCell(pagePat.pattern.label)} (\`${escapeMdCell(pagePat.pattern.id)}\`, ${pagePat.tone}${pagePat.source === "page" ? ", kustom" : ""})`;
            return `| \`${escapeMdCell(p.key)}\` | ${escapeMdCell(p.title)} | \`${escapeMdCell(p.route)}\` | ${escapeMdCell(p.status)} (v${p.version}) | ${patCell} | ${escapeMdCell(p.purpose)} |`;
          })
          .join("\n")
      : "| _Belum ada halaman_ | - | - | - | - | - |";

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

  const paletteSummary = params.foundation
    ? `${params.foundation.name} (\`${params.foundation.slug}\`, font display \`${styleDef.fontDisplayName}\`)`
    : `Warna Asli Gaya (${styleDef.number}. ${styleDef.name}, font display \`${styleDef.fontDisplayName}\`)`;

  const comboSummary =
    params.backgroundPatternCombo && params.backgroundPatternCombo.length > 0
      ? params.backgroundPatternCombo
          .map((item) => {
            const pat = resolveDesignUiStylePattern(styleDef.slug, item.pattern);
            return `${pat.label} (\`${pat.id}\`, ${item.tone})`;
          })
          .join(", ")
      : null;

  const sections = [
    `# DESIGN.md - ${escapeMdCell(params.projectTitle)}`,
    "",
    `- **Platform:** ${params.platform.toUpperCase()}`,
    `- **Palet Warna:** ${paletteSummary}`,
    `- **Gaya UI/UX:** ${styleDef.number}. ${styleDef.name} (\`${styleDef.slug}\` - ${styleDef.category})`,
    `- **Pola Latar:** ${activePattern.label} (\`${activePattern.id}\`) · Mode ${defaultPatternTone === "colored" ? "Berwarna (Asli Kit)" : "Netral"}`,
    ...(comboSummary
      ? [`- **Kombinasi Pola Proyek (${params.backgroundPatternCombo!.length}):** ${comboSummary}`]
      : []),
    `- **Mode:** ${params.tokens.mode}`,
    "",
    "## 1. Token Desain (CSS Variables)",
    "",
    "```css",
    cssVars,
    "```",
    "",
    "## 2. Paduan Gaya UI/UX & Palet Warna",
    "",
    ...(params.foundation
      ? [
          `### Aturan Palet Warna (${params.foundation.name})`,
          params.foundation.rulesMd,
          "",
        ]
      : [
          `### Mode Warna Asli Gaya (${styleDef.number}. ${styleDef.name})`,
          "Pengguna tidak memilih palet warna kustom, sehingga gaya memakai warna autentik, kontras, dan tipografi bawaan kit.",
          "",
        ]),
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
    "- Root wrapper halaman (`.app-shell`, `.auth-wrap`, `.vk-screen`, atau kontainer `min-height: 100dvh`) wajib memakai `background: transparent` agar pola latar `<body>` tetap terlihat.",
    "",
    "**Hindari (Anti-Patterns):**",
    ...styleDef.antiPatterns.map((a) => `- ${a}`),
    "",
    buildStyleKitMarkdownSection(styleDef.slug, effectLevel, activePattern.id),
    "",
    "## 3. Aturan Platform",
    "",
    platformRules.map((r) => `- ${r}`).join("\n"),
    "",
    "## 4. Daftar Halaman & Rute",
    "",
    "| Key | Judul | Rute | Status | Pola Latar | Tujuan |",
    "|---|---|---|---|---|---|",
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
