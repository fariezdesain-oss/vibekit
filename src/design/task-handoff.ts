import {
  buildSurfaceModeGuidance,
  resolvePageSurfaceMode,
} from "@/design/craft-contract";
import { listCraftGuideResourceUris } from "@/design/craft-guides";
import type { DesignTokens } from "@/design/foundations/catalog";
import {
  buildInteractiveStyleCss,
  renderKitCss,
  renderKitPaletteBridgeCss,
  renderKitRadiusBridgeCss,
} from "@/design/render";
import {
  isCustomDesignUiStyle,
  resolveDesignUiStyleBySlug,
  resolveEffectivePagePattern,
  type DesignUiStyleSelection,
} from "@/design/styles/catalog";
import { renderMotionKitCss } from "@/design/styles/kit/motion";
import { buildMotionStackContract } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderBackgroundPatternCss } from "@/design/styles/pattern-css";
import type {
  DesignCraftScoreSummary,
  DesignLintResultJson,
} from "@/design/types";
import type {
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
  DesignSurfaceMode,
  DesignTokensOverride,
} from "@/lib/schemas/design";
import { isSystemFoundationFeatureKey } from "@/lib/schemas/task";

export interface DesignTaskMotionSelectors {
  headings: string;
  text: string;
  cards: string;
  buttons: string;
}

export type DesignTaskMotionContract =
  | {
      mode: "style_kit";
      packages: readonly ["gsap", "motion", "lenis"];
      profile: ReturnType<typeof buildMotionStackContract>;
      motion_css: string;
      selectors: DesignTaskMotionSelectors;
    }
  | {
      mode: "custom_figma_grade";
      packages: readonly ["framer-motion", "lucide-react"];
      profile: null;
      motion_css: null;
      figma_grade_guidance: string;
    };

const RUNTIME_SELECTORS: DesignTaskMotionSelectors = {
  headings:
    '.vk-showcase-h1, .vk-showcase-h2, [data-vk-reveal="words"], main h1, main h2',
  text: '[data-vk-reveal="text"], main header p, main section > p, main > p',
  cards:
    '.vk-card, .vk-stat, [data-vk-reveal="card"], .card, [data-vk-card="true"], .nb-card, .nb-stat, .cl-card, .cl-stat, .gl-card, .gl-stat, .mx-card, .mx-stat, .nm-card, .nm-stat',
  buttons:
    'main button:not(:disabled), main .vk-btn:not(:disabled), main .nb-btn:not(:disabled), main .cl-btn:not(:disabled), main .gl-btn:not(:disabled), main .mx-btn:not(:disabled), main .nm-btn:not(:disabled), main a[data-link], main a[data-vk-target], [data-vk-reveal="button"]',
};

const THEME_FOUNDATION_TASK_RE =
  /\b(setup|init|fondasi|foundation|tema|theme|token|style|styling|desain|design|layout|shell|motion|animasi|animation|font|typography)\b/i;

export function buildDesignMotionContractForTask(params: {
  uiStyle: DesignUiStyleSelection | string | null | undefined;
  effectLevel?: DesignEffectLevel;
}): DesignTaskMotionContract {
  if (isCustomDesignUiStyle(params.uiStyle)) {
    return {
      mode: "custom_figma_grade",
      packages: ["framer-motion", "lucide-react"],
      profile: null,
      motion_css: null,
      figma_grade_guidance:
        "Mode Bebas kualitas Figma: gunakan framer-motion untuk entrance halus, hover/tap micro-interaction tombol/kartu, serta transisi modal/tab dengan menghormati prefers-reduced-motion.",
    };
  }

  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const kit = resolveStyleKit(styleDef.slug);
  const level = params.effectLevel ?? "balanced";
  return {
    mode: "style_kit",
    packages: ["gsap", "motion", "lenis"],
    profile: buildMotionStackContract(kit.slug, level),
    motion_css: renderMotionKitCss(kit.motion, kit.dials.motion),
    selectors: RUNTIME_SELECTORS,
  };
}

export function buildDesignPatternCssForPage(params: {
  uiStyle: DesignUiStyleSelection | string | null | undefined;
  tokensOverride?: DesignTokensOverride | null;
  pageKey?: string | null;
}): string | null {
  if (isCustomDesignUiStyle(params.uiStyle)) {
    return null;
  }
  const resolved = resolveEffectivePagePattern({
    uiStyle: params.uiStyle,
    tokensOverride: params.tokensOverride,
    pageKey: params.pageKey,
  });
  const css = renderBackgroundPatternCss({
    uiStyle: params.uiStyle,
    patternId: resolved.pattern.id,
    tone: resolved.tone,
  }).trim();
  return css.length > 0 ? css : null;
}

export interface TaskCraftHandoffSummary {
  surface_mode: DesignSurfaceMode;
  design_read: string | null;
  craft_score: DesignCraftScoreSummary | null;
  craft_checklist: string[];
  guide_resource_uris: ReturnType<typeof listCraftGuideResourceUris>;
}

/**
 * Returns the canonical on-demand MCP Resource URI for an official Style Kit CSS bundle.
 */
export function buildKitCssResourceUri(projectId: string): string {
  return `vibekit://project/${projectId}/design/kit-css`;
}

/**
 * Assembles the exact CSS stylesheet used in DesignKit preview for the 6 official Style Kits
 * (kit base/skin + palette/radius bridge + interactive focus/hover rules), or null for Mode Bebas.
 */
export function buildDesignKitCssForTask(params: {
  uiStyle?: DesignUiStyleSelection | string | null;
  platform: DesignPlatform;
  tokens: DesignTokens;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  radiusPreset?: DesignRadiusPreset | null;
}): string | null {
  if (isCustomDesignUiStyle(params.uiStyle)) {
    return null;
  }
  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const parts = [
    renderKitCss(styleDef.slug, params.platform),
    renderKitPaletteBridgeCss({
      uiStyle: styleDef.slug,
      tokens: params.tokens,
      hasCustomPalette: Boolean(params.hasCustomPalette),
      hasPrimaryOverride: Boolean(params.hasPrimaryOverride),
    }),
    renderKitRadiusBridgeCss({
      uiStyle: styleDef.slug,
      tokens: params.tokens,
      radiusPreset: params.radiusPreset,
    }),
    buildInteractiveStyleCss(styleDef.slug),
  ]
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  return parts.join("\n\n");
}

/**
 * Resolves Impeccable Surface Mode, Design Read, Craft Score, and focused Anti-Slop checklist
 * for a DesignKit page being handed off to implementation tasks.
 */
export function buildTaskCraftHandoff(params: {
  uiStyle?: DesignUiStyleSelection | string | null;
  tokensOverride?: DesignTokensOverride | null;
  page: {
    key: string;
    title?: string;
    route?: string;
    purpose?: string;
    lint?: DesignLintResultJson | null;
  };
  language?: string | null;
}): TaskCraftHandoffSummary {
  const isCustomStyle = isCustomDesignUiStyle(params.uiStyle);
  const surfaceMode = resolvePageSurfaceMode({
    pageKey: params.page.key,
    explicitModes: params.tokensOverride?.pageSurfaceModes,
    page: {
      key: params.page.key,
      title: params.page.title,
      route: params.page.route,
      purpose: params.page.purpose,
    },
  });
  return {
    surface_mode: surfaceMode,
    design_read: params.tokensOverride?.designRead ?? null,
    craft_score: params.page.lint?.craftScore ?? null,
    craft_checklist: buildSurfaceModeGuidance(
      surfaceMode,
      isCustomStyle,
      params.language ?? "id",
    ),
    guide_resource_uris: listCraftGuideResourceUris(),
  };
}

export function isThemeOrFoundationTask(task: {
  key?: string;
  featureKey?: string | null;
  title: string;
  description: string;
  isFirstTask: boolean;
}): boolean {
  if (task.featureKey && isSystemFoundationFeatureKey(task.featureKey)) {
    return true;
  }
  if (task.isFirstTask) return true;
  return THEME_FOUNDATION_TASK_RE.test(`${task.title} ${task.description}`);
}

export function buildTaskUiImplementationRules(params: {
  language?: string | null;
  platforms: readonly string[];
  designPlatform: string;
  isCustomStyle: boolean;
  styleName: string;
  effectLevel: DesignEffectLevel;
  motionPackages: readonly string[];
  pageKey?: string;
  htmlOmitted?: boolean;
  surfaceMode?: DesignSurfaceMode;
  referenceCount?: number;
  kitCssResourceUri?: string | null;
}): string[] {
  const isEn = params.language === "en";
  const rules: string[] = [
    isEn
      ? "Implement the UI faithfully from DESIGN.md: structure, copy, section order, shared_css, and --vk-* tokens. Translate .vk-modal CRUD dialogs into accessible dialogs with focus trap and Escape support. Preview HTML is a reference; for Mobile (Expo), translate tokens and layout into native components rather than copying raw HTML."
      : "Implementasikan UI mengikuti desain: struktur, teks, urutan bagian, shared_css, dan token dari DESIGN.md. Terjemahkan variabel --vk-* ke sistem styling proyek serta ubah .vk-modal menjadi dialog aksesibel (focus trap & Esc). Jangan menambah elemen di luar desain tanpa alasan. Untuk Mobile (Expo), ikuti token dan struktur, bukan HTML mentah.",
  ];

  const isWeb =
    params.designPlatform !== "mobile" &&
    (params.platforms.length === 0 || platformsIncludesWeb(params.platforms));

  if (isWeb) {
    if (params.isCustomStyle) {
      rules.push(
        isEn
          ? "Web UI Standard (Mode Bebas / Figma-grade, unless PRD/template sets a non-React stack like Astro/Flutter): build with React Functional Components + TypeScript, Tailwind CSS exclusively, 'lucide-react' icons, 'framer-motion' for smooth transitions and micro-interactions (respecting prefers-reduced-motion), and clean shadcn/ui-style components faithfully matching DESIGN.md layout, typography, shared_css, and --vk-* tokens."
          : "Standar Implementasi UI Web (Mode Bebas / Setara Figma, kecuali PRD/template menetapkan stack non-React seperti Astro/Flutter): gunakan React Functional Components + TypeScript, styling eksklusif Tailwind CSS, ikon 'lucide-react', animasi halus & micro-interactions dari 'framer-motion' (hormati prefers-reduced-motion), serta komponen bersih bergaya shadcn/ui (border rapi, kontras tinggi, dukungan dark/light) sambil menerjemahkan tata letak, typography, shared_css, dan token --vk-* dari DESIGN.md secara setia.",
      );
    } else {
      const pkgs = params.motionPackages.join(" + ");
      rules.push(
        isEn
          ? `Web UI & Motion Standard (${params.styleName} Style Kit, effect_level="${params.effectLevel}"): install and wire ${pkgs} according to context.design.motion_stack.profile (scroll words reveal with GSAP ScrollTrigger, card/button inView & tactile hover/press with Motion, smooth scroll with Lenis when enabled, respecting prefers-reduced-motion). Preserve authentic ${params.styleName} Style DNA (borders, hard/soft shadows, radius, typography, pattern_css, motion_css) at Figma-grade production quality — do NOT replace its motion or aesthetics with framer-motion or default shadcn/ui rounded styling.`
          : `Standar UI & Motion Web (Gaya ${params.styleName}, effect_level="${params.effectLevel}"): pasang dan aktifkan ${pkgs} sesuai parameter context.design.motion_stack.profile (reveal judul GSAP ScrollTrigger, animasi inView & hover/press kartu/tombol Motion, smooth scroll Lenis bila aktif, hormati prefers-reduced-motion). Pertahankan Style DNA asli ${params.styleName} (border, shadow khas, radius, typography, pattern_css, motion_css) dengan kualitas produksi setara Figma — JANGAN menggantinya menjadi framer-motion atau menimpa estetika kit dengan styling bawaan shadcn/ui.`,
      );
    }
  } else if (params.designPlatform === "mobile") {
    rules.push(
      isEn
        ? "Mobile UI & Motion Standard: translate --vk-* tokens, typography, section order, and style motion timing into React Native / Expo components and native transitions (e.g. Reanimated / Animated, respecting reduced motion)."
        : "Standar UI & Motion Mobile: terjemahkan token --vk-*, typography, urutan bagian, dan ritme gerak gaya ke komponen React Native / Expo serta transisi native yang halus (hormati reduced motion).",
    );
  }

  const surfaceHint = params.surfaceMode
    ? isEn
      ? `Follow surface_mode="${params.surfaceMode}" in context.design.craft_checklist and consult vibekit://designkit/craft-guides/{topic} when tuning typography, color, layout, motion, copy, a11y, or surfaces. `
      : `Patuhi surface_mode="${params.surfaceMode}" pada context.design.craft_checklist dan baca vibekit://designkit/craft-guides/{topic} bila perlu detail tipografi, warna, layout, gerak, copy, a11y, atau permukaan. `
    : "";

  rules.push(
    isEn
      ? `${surfaceHint}Craft & Anti-Slop Discipline: keep semantic buttons/links with cursor:pointer and visible :focus-visible rings, avoid nested cards, em dashes, and fake filler names (John Doe/Acme), and verify every empty/loading/error state plus interactive control before calling complete_task.`
      : `${surfaceHint}Disiplin Craft & Anti-Slop: gunakan tombol/tautan semantik dengan cursor:pointer dan fokus ring :focus-visible jelas, hindari kartu bersarang, em dash, maupun data fiktif (John Doe/Acme), serta pastikan seluruh state empty/loading/error dan setiap kontrol benar-benar berfungsi sebelum memanggil complete_task.`,
  );

  if (params.kitCssResourceUri && !params.isCustomStyle) {
    rules.push(
      isEn
        ? `If global kit styles are not yet wired, fetch the exact Style Kit CSS via resource ${params.kitCssResourceUri} or get_task_design with include=["kit_css"] instead of guessing component shadows/borders.`
        : `Jika stylesheet kelas kit global belum terpasang, ambil CSS Style Kit asli lewat resource ${params.kitCssResourceUri} atau get_task_design dengan include=["kit_css"] agar border, radius, dan shadow komponen persis pratinjau DesignKit.`,
    );
  }

  if (params.referenceCount && params.referenceCount > 0) {
    rules.push(
      isEn
        ? `This project has ${params.referenceCount} DesignKit visual/brief reference(s). Call get_task_design with include=["references"] before coding if you have not inspected them yet.`
        : `Project ini memiliki ${params.referenceCount} file referensi visual/brief di DesignKit. Panggil get_task_design dengan include=["references"] bila belum meninjaunya sebelum mengoding UI.`,
    );
  }

  if (params.htmlOmitted && params.pageKey) {
    rules.push(
      isEn
        ? `HTML for page "${params.pageKey}" exceeds 40 KB and was omitted. Call get_task_design with page_key="${params.pageKey}" to read the full HTML.`
        : `HTML halaman "${params.pageKey}" > 40 KB sehingga tidak disisipkan langsung. Panggil get_task_design dengan page_key="${params.pageKey}" untuk membaca HTML lengkapnya.`,
    );
  }

  return rules;
}

function platformsIncludesWeb(platforms: readonly string[]): boolean {
  return platforms.includes("web");
}

export function buildFoundationDesignRules(params: {
  language?: string | null;
  isCustomStyle: boolean;
  styleName: string;
  motionPackages: readonly string[];
  hasSharedCss: boolean;
  hasPatternCss: boolean;
  kitCssResourceUri?: string | null;
  referenceCount?: number;
}): string[] {
  const isEn = params.language === "en";
  const pkgs = params.motionPackages.join(", ");
  const extras = [
    params.hasSharedCss ? "shared_css" : null,
    params.hasPatternCss ? "pattern_css" : null,
    !params.isCustomStyle ? "motion_css" : null,
  ]
    .filter(Boolean)
    .join(", ");

  if (isEn) {
    const out = [
      `This project uses DesignKit (${params.isCustomStyle ? "Mode Bebas / Figma-grade" : params.styleName}). Because this is a foundation/theme setup task, context.design_foundation is attached automatically.`,
      `Install animation & icon dependencies (${pkgs}) in package.json, load the configured Google Fonts (typography), and include --vk-* CSS variables${extras ? ` plus ${extras}` : ""} in global styles.`,
      params.isCustomStyle
        ? "Create reusable MotionConfig / framer-motion entrance & modal transition helpers respecting prefers-reduced-motion and clean shared layout primitives ready for upcoming UI tasks."
        : `Create the shared ${params.styleName} motion provider/helpers (GSAP + ScrollTrigger, Motion inView/hover, Lenis smooth scroll with prefers-reduced-motion guard) and reusable layout/button/card primitives so all UI pages inherit the exact Style Kit motion and feel.`,
    ];
    if (params.kitCssResourceUri && !params.isCustomStyle) {
      out.push(
        `Fetch the full ${params.styleName} Style Kit stylesheet via resource ${params.kitCssResourceUri} (or get_task_design include=["kit_css"]) and include it in global styles so all kit classes (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*/.vk-*) match the DesignKit preview.`,
      );
    }
    if (params.referenceCount && params.referenceCount > 0) {
      out.push(
        `Inspect the ${params.referenceCount} visual/brief reference(s) via get_task_design include=["references"] while setting up theme tokens and shell primitives.`,
      );
    }
    return out;
  }

  const out = [
    `Project ini memakai DesignKit (${params.isCustomStyle ? "Mode Bebas / Setara Figma" : `Gaya ${params.styleName}`}). Karena ini task setup/fondasi tema, context.design_foundation disertakan otomatis.`,
    `Pasang dependensi animasi (${pkgs}) di package.json, muat Google Fonts sesuai typography, serta pasang variabel CSS --vk-*${extras ? ` beserta ${extras}` : ""} di stylesheet global.`,
    params.isCustomStyle
      ? "Siapkan utilitas/komponen dasar framer-motion (entrance, hover/tap, dialog transition, serta prefers-reduced-motion) dan layout/primitif UI bergaya shadcn/ui yang siap dipakai seluruh halaman berikutnya."
      : `Siapkan provider/utilitas motion ${params.styleName} (GSAP + ScrollTrigger, Motion inView/hover, Lenis smooth scroll lengkap dengan guard prefers-reduced-motion) serta shell/komponen dasar agar seluruh task halaman UI langsung memiliki efek gerak dan estetika kit yang utuh.`,
  ];
  if (params.kitCssResourceUri && !params.isCustomStyle) {
    out.push(
      `Ambil stylesheet lengkap Style Kit ${params.styleName} lewat resource ${params.kitCssResourceUri} (atau get_task_design include=["kit_css"]) dan pasang di CSS global agar seluruh kelas kit (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*/.vk-*) sama persis dengan pratinjau DesignKit.`,
    );
  }
  if (params.referenceCount && params.referenceCount > 0) {
    out.push(
      `Tinjau ${params.referenceCount} file referensi visual/brief lewat get_task_design include=["references"] agar token dan tata letak awal selaras dengan arahan referensi.`,
    );
  }
  return out;
}
