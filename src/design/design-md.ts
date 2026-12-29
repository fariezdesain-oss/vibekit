import { resolveDesignPagePlatform } from "@/core/design-state";
import type { DesignReferenceKind } from "@/core/design-references";
import {
  buildCraftRulesDigest,
  resolvePageSurfaceMode,
} from "@/design/craft-contract";
import { listCraftGuideResourceUris } from "@/design/craft-guides";
import type {
  DesignFoundationSeed,
  DesignTokens,
} from "@/design/foundations/catalog";
import {
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
  resolveEffectivePagePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { buildStyleKitMarkdownSection } from "@/design/styles/kit/contract";
import { buildCustomMotionStackMarkdownSection } from "@/design/styles/kit/motion-stack";
import { buildPluginsMarkdownSection } from "@/design/plugins/registry";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderCssVariables } from "@/design/tokens";
import { extractPrimaryFontName } from "@/design/typography";
import type {
  DesignBackgroundPatternTone,
  DesignCustomPalette,
  DesignEffectLevel,
  DesignPagePatternEntry,
  DesignPagePlatform,
  DesignPlatform,
  DesignRadiusPreset,
  DesignSurfaceMode,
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
  customPalette?: DesignCustomPalette | null;
  uiStyle?: DesignUiStyleSelection | string | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  backgroundPatternCombo?: readonly DesignPagePatternEntry[] | null;
  pageBackgroundPatterns?: Readonly<Record<string, DesignPagePatternEntry>> | null;
  pageSurfaceModes?: Readonly<Record<string, DesignSurfaceMode>> | null;
  designRead?: string | null;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  sharedCss?: string | null;
  enabledPlugins?: readonly string[] | null;
  sandboxMode?: "standard" | "open_sandbox" | null;
  sandboxDependencies?: Readonly<Record<string, string>> | null;
  tokens: DesignTokens;
  pages: ReadonlyArray<{
    key: string;
    title: string;
    route: string;
    purpose: string;
    platform?: DesignPagePlatform | null;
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
  const isCustomStyle = isCustomDesignUiStyle(params.uiStyle);
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const effectiveStyleKey: DesignUiStyleSelection = isCustomStyle
    ? "custom"
    : styleDef.slug;
  const activePattern = resolveDesignUiStylePattern(
    styleDef.slug,
    isCustomStyle ? "none" : params.backgroundPattern,
  );
  const defaultPatternTone: DesignBackgroundPatternTone =
    !isCustomStyle && params.backgroundPatternTone === "colored"
      ? "colored"
      : "neutral";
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
    effectiveStyleKey,
    effectLevel,
    params.radiusPreset,
  );
  const platformRules = getPlatformRules(params.platform);

  const isMultiPlatform = params.platform === "both";
  const pageRows =
    params.pages.length > 0
      ? params.pages
          .map((p) => {
            const pagePlat = resolveDesignPagePlatform(p.platform, params.platform);
            const surfaceMode = resolvePageSurfaceMode({
              pageKey: p.key,
              explicitModes: params.pageSurfaceModes,
              page: { key: p.key, title: p.title, route: p.route, purpose: p.purpose },
            });
            const platCol = isMultiPlatform
              ? ` ${pagePlat === "mobile" ? "Mobile" : "Web"} |`
              : "";
            if (isCustomStyle) {
              return `| \`${escapeMdCell(p.key)}\` | ${escapeMdCell(p.title)} | \`${escapeMdCell(p.route)}\` |${platCol} \`${surfaceMode}\` | ${escapeMdCell(p.status)} (v${p.version}) | Bebas (Sesuai Referensi) | ${escapeMdCell(p.purpose)} |`;
            }
            const pagePat = resolveEffectivePagePattern({
              uiStyle: styleDef.slug,
              tokensOverride: tokensOverrideForPattern,
              pageKey: p.key,
            });
            const patCell = `${escapeMdCell(pagePat.pattern.label)} (\`${escapeMdCell(pagePat.pattern.id)}\`, ${pagePat.tone}${pagePat.source === "page" ? ", kustom" : ""})`;
            return `| \`${escapeMdCell(p.key)}\` | ${escapeMdCell(p.title)} | \`${escapeMdCell(p.route)}\` |${platCol} \`${surfaceMode}\` | ${escapeMdCell(p.status)} (v${p.version}) | ${patCell} | ${escapeMdCell(p.purpose)} |`;
          })
          .join("\n")
      : isMultiPlatform
        ? "| _Belum ada halaman_ | - | - | - | - | - | - | - |"
        : "| _Belum ada halaman_ | - | - | - | - | - | - |";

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

  const activeDisplayFont = extractPrimaryFontName(
    params.tokens.font.display,
    isCustomStyle ? "Plus Jakarta Sans" : styleDef.fontDisplayName,
  );
  const activeBodyFont = extractPrimaryFontName(params.tokens.font.body, "Inter");
  const activeMonoFont = extractPrimaryFontName(
    params.tokens.font.mono,
    "JetBrains Mono",
  );

  const paletteSummary = params.customPalette
    ? `${escapeMdCell(params.customPalette.name ?? "Palet Kustom Referensi")} (ekstraksi dari referensi pengguna)`
    : params.foundation
      ? `${params.foundation.name} (\`${params.foundation.slug}\`, font display \`${activeDisplayFont}\`)`
      : isCustomStyle
        ? "Bebas (mengikuti gambar palet & arahan pengguna)"
        : `Warna Asli Gaya (${styleDef.number}. ${styleDef.name}, font display \`${activeDisplayFont}\`)`;

  const comboSummary =
    !isCustomStyle &&
    params.backgroundPatternCombo &&
    params.backgroundPatternCombo.length > 0
      ? params.backgroundPatternCombo
          .map((item) => {
            const pat = resolveDesignUiStylePattern(styleDef.slug, item.pattern);
            return `${pat.label} (\`${pat.id}\`, ${item.tone})`;
          })
          .join(", ")
      : null;

  const styleSectionLines = isCustomStyle
    ? [
        "### Mode Bebas (Sesuai Arahan & Referensi Pengguna)",
        "Proyek ini memakai mode gaya bebas: AI agent menyesuaikan komposisi visual, tipografi, border, bayangan, ikon SVG inline, dan palet warna langsung dari `user_brief`, gambar contoh template, dan gambar palet warna yang dilampirkan pengguna.",
        "",
        "**Aturan Konsistensi Mode Bebas:**",
        "- Gunakan token `var(--vk-color-*)` di seluruh komponen agar warna konsisten lintas halaman (dan dapat diperbarui serempak lewat `custom_palette`). Jika user tidak menyebut gaya tertentu, gunakan estetika bersih bergaya `shadcn/ui` + ikon SVG inline bergaya Lucide + `data-vk-reveal=\"words\"`.",
        "- Semua kontrol aksi wajib menggunakan elemen semantik (`<button type=\"button|submit\">`, `<input type=\"submit|button\">`, atau `<a href=\"#\" data-link=\"page_key\">`) dengan `:hover`, `:active`, `:focus-visible`, dan `:disabled`.",
        "- Jaga kontras teks >= 4.5:1, ukuran font isi >= 14px (label >= 12px), area sentuh mobile >= 44px, serta gunakan `.vk-modal` + `.vk-form-grid` untuk dialog Tambah/Ubah/Hapus.",
        "",
        "**Panduan Implementasi Produksi (Web React di VibeKit):**",
        "- Saat menerjemahkan pratinjau HTML DesignKit ini menjadi kode aplikasi nyata di tahap implementasi VibeKit (kecuali PRD/template menetapkan stack non-React seperti Astro/Expo/Flutter): gunakan React Functional Components + TypeScript, styling eksklusif Tailwind CSS, ikon `lucide-react`, komponen bergaya `shadcn/ui`, dan primitif motion StrictMode-safe (`MotionProvider`, `SplitWordsHeading`, `RevealCard`, `RevealSection` dari `vibekit://designkit/craft-guides/motion`) memakai `gsap` (`ScrollTrigger`), `motion` (`motion/react` `whileInView` + `whileHover`), serta `lenis` sambil mempertahankan tata letak, gaya visual, dan token `--vk-*` dari dokumen ini.",
        "",
        buildCustomMotionStackMarkdownSection(effectLevel),
        "",
      ]
    : [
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
      ];

  const craftDigestLines = buildCraftRulesDigest({
    isCustomStyle,
    styleName: styleDef.name,
    dials: isCustomStyle ? undefined : resolveStyleKit(styleDef.slug).dials,
    designRead: params.designRead,
    language: "id",
  });
  const guideUris = Object.entries(listCraftGuideResourceUris())
    .map(([topic, uri]) => `\`${topic}\`: \`${uri}\``)
    .join(" · ");

  const pluginsSection = buildPluginsMarkdownSection(params.enabledPlugins);
  const sandboxDepsEntries = Object.entries(params.sandboxDependencies ?? {});
  const hasWebgl3dDep = Boolean(
    params.sandboxDependencies &&
      ("three" in params.sandboxDependencies ||
        "@react-three/fiber" in params.sandboxDependencies),
  );
  const sandboxSection =
    isCustomStyle && params.sandboxMode === "open_sandbox"
      ? [
          "### Mode Eksekusi: Open Sandbox (React / Three.js / ESM)",
          "Proyek memakai sub-mode **Open Sandbox** pada Mode Gaya Bebas: halaman dapat menyertakan kode modul TSX/ESM interaktif (`sandbox_code`) selain fragmen HTML fallback.",
          ...(sandboxDepsEntries.length > 0
            ? [
                `- **Dependensi Sandbox Terdaftar:** ${sandboxDepsEntries.map(([k, v]) => `\`${k}@${v}\``).join(", ")}`,
              ]
            : []),
          ...(hasWebgl3dDep
            ? [
                `- **Panduan 3D WebGL:** Baca \`${listCraftGuideResourceUris()["webgl-3d"]}\` (Three.js + \`three/addons/\`, \`GLTFLoader\`, \`ScrollTrigger\` + \`Lenis\`, hygiene GPU \`dispose()\`).`,
                "- **Handoff Produksi Next.js:** Bungkus scene WebGL di komponen `\"use client\"` yang dimuat dengan `next/dynamic(() => import(\"./Scene3D\"), { ssr: false })` dan salin aset `.glb` dari `assets/<slug>.glb` ke `public/models/<slug>.glb`.",
              ]
            : []),
        ].join("\n")
      : null;

  const sections = [
    `# DESIGN.md - ${escapeMdCell(params.projectTitle)}`,
    "",
    `- **Platform:** ${params.platform === "both" ? "WEB + MOBILE" : params.platform.toUpperCase()}`,
    `- **Palet Warna:** ${paletteSummary}`,
    isCustomStyle
      ? "- **Gaya UI/UX:** Bebas / Kustom (`custom` — mengikuti arahan & referensi pengguna)"
      : `- **Gaya UI/UX:** ${styleDef.number}. ${styleDef.name} (\`${styleDef.slug}\` - ${styleDef.category})`,
    ...(isCustomStyle
      ? []
      : [
          `- **Pola Latar:** ${activePattern.label} (\`${activePattern.id}\`) · Mode ${defaultPatternTone === "colored" ? "Berwarna (Asli Kit)" : "Netral"}`,
        ]),
    ...(comboSummary
      ? [`- **Kombinasi Pola Proyek (${params.backgroundPatternCombo!.length}):** ${comboSummary}`]
      : []),
    `- **Tipografi:** Display \`${activeDisplayFont}\` · Body \`${activeBodyFont}\` · Mono \`${activeMonoFont}\``,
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
    ...styleSectionLines,
    "### Standar Kualitas Anti-Slop & Impeccable",
    ...craftDigestLines,
    `- **Panduan Spesialis (MCP Resource):** ${guideUris}`,
    "",
    ...(pluginsSection ? [pluginsSection, ""] : []),
    ...(sandboxSection ? [sandboxSection, ""] : []),
    ...(params.sharedCss?.trim()
      ? [
          "### Master Components CSS (Shared Project Styles)",
          "Stylesheet bersama berikut otomatis disuntikkan ke seluruh halaman proyek (`#vk-shared`) agar header, sidebar, kartu, tombol, dan tabel konsisten lintas layer:",
          "",
          "```css",
          params.sharedCss.trim(),
          "```",
          "",
        ]
      : []),
    "## 3. Aturan Platform",
    "",
    platformRules.map((r) => `- ${r}`).join("\n"),
    "",
    "## 4. Daftar Halaman & Rute",
    "",
    isMultiPlatform
      ? "| Key | Judul | Rute | Platform | Mode Permukaan | Status | Pola Latar | Tujuan |"
      : "| Key | Judul | Rute | Mode Permukaan | Status | Pola Latar | Tujuan |",
    isMultiPlatform
      ? "|---|---|---|---|---|---|---|---|"
      : "|---|---|---|---|---|---|---|",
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
