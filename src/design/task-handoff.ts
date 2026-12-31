import {
  buildSurfaceModeGuidance,
  resolvePageSurfaceMode,
} from "@/design/craft-contract";
import { listCraftGuideResourceUris } from "@/design/craft-guides";
import type { DesignTokens } from "@/design/foundations/catalog";
import { REQUIRED_MOTION_PRIMITIVES } from "@/design/motion/react-primitives-guide";
import { collectPluginProductionPackages } from "@/design/plugins/registry";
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
import {
  buildCustomMotionStackContract,
  buildMotionStackContract,
  type MotionStackContract,
} from "@/design/styles/kit/motion-stack";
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

const MOTION_BLUEPRINT_RESOURCE_URI = listCraftGuideResourceUris().motion;
const WEBGL_3D_GUIDE_RESOURCE_URI = listCraftGuideResourceUris()["webgl-3d"];

export function hasWebgl3dStack(
  deps?: Readonly<Record<string, string>> | null,
): boolean {
  if (!deps) return false;
  return Object.hasOwn(deps, "three") || Object.hasOwn(deps, "@react-three/fiber");
}

export type DesignTaskMotionContract =
  | {
      mode: "style_kit";
      packages: readonly ["gsap", "motion", "lenis"];
      profile: MotionStackContract;
      motion_css: string;
      selectors: DesignTaskMotionSelectors;
      required_primitives: readonly string[];
      blueprint_resource_uri: string;
    }
  | {
      mode: "custom_figma_grade";
      packages: readonly ["gsap", "motion", "lenis", "lucide-react"];
      profile: MotionStackContract;
      motion_css: null;
      selectors: DesignTaskMotionSelectors;
      required_primitives: readonly string[];
      blueprint_resource_uri: string;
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
  /\b(setup|init|fondasi|foundation|tema|theme|token|style|styling|desain|design|layout|shell|motion|animasi|animation|font|typography|komponen|component|navbar|sidebar|header|footer|modal|dialog|card|halaman|page|frontend|tampilan|ui)\b/i;

const PURE_BACKEND_TASK_RE =
  /\b(api|endpoint|route handler|migrasi|migration|schema|skema|database|postgresql|postgres|drizzle|sql|webhook|cron|worker|seed|seeder)\b/i;

const EXPLICIT_UI_SCOPE_RE =
  /\b(ui|frontend|halaman|page|komponen|component|navbar|sidebar|header|footer|modal|dialog|card|layout|shell|tema|theme|tampilan)\b/i;

export function buildDesignMotionContractForTask(params: {
  uiStyle: DesignUiStyleSelection | string | null | undefined;
  effectLevel?: DesignEffectLevel;
  enabledPlugins?: readonly string[] | null;
}): DesignTaskMotionContract {
  const level = params.effectLevel ?? "balanced";
  const pluginPackages = collectPluginProductionPackages(params.enabledPlugins);
  if (isCustomDesignUiStyle(params.uiStyle)) {
    const mergedPackages = Array.from(
      new Set(["gsap", "motion", "lenis", "lucide-react", ...pluginPackages]),
    ) as unknown as readonly ["gsap", "motion", "lenis", "lucide-react"];
    return {
      mode: "custom_figma_grade",
      packages: mergedPackages,
      profile: buildCustomMotionStackContract(level),
      motion_css: null,
      selectors: RUNTIME_SELECTORS,
      required_primitives: REQUIRED_MOTION_PRIMITIVES,
      blueprint_resource_uri: MOTION_BLUEPRINT_RESOURCE_URI,
      figma_grade_guidance:
        "Mode Bebas kualitas Figma: gunakan stack terpadu gsap (ScrollTrigger per kata via SplitWordsHeading), motion/react (inView + hover kartu/komponen via RevealCard & RevealSection), lenis (via MotionProvider saat aktif), dan lucide-react dengan menghormati prefers-reduced-motion.",
    };
  }

  const styleDef = resolveDesignUiStyleBySlug(params.uiStyle);
  const kit = resolveStyleKit(styleDef.slug);
  const mergedKitPackages = Array.from(
    new Set(["gsap", "motion", "lenis", ...pluginPackages]),
  ) as unknown as readonly ["gsap", "motion", "lenis"];
  return {
    mode: "style_kit",
    packages: mergedKitPackages,
    profile: buildMotionStackContract(kit.slug, level),
    motion_css: renderMotionKitCss(kit.motion, kit.dials.motion),
    selectors: RUNTIME_SELECTORS,
    required_primitives: REQUIRED_MOTION_PRIMITIVES,
    blueprint_resource_uri: MOTION_BLUEPRINT_RESOURCE_URI,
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
  const text = `${task.title} ${task.description}`;
  if (PURE_BACKEND_TASK_RE.test(text) && !EXPLICIT_UI_SCOPE_RE.test(text)) {
    return false;
  }
  return THEME_FOUNDATION_TASK_RE.test(text);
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
  sandboxCodeOmitted?: boolean;
  surfaceMode?: DesignSurfaceMode;
  referenceCount?: number;
  kitCssResourceUri?: string | null;
  sandboxDependencies?: Readonly<Record<string, string>> | null;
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
  const isMobile =
    params.designPlatform === "mobile" ||
    params.designPlatform === "both" ||
    params.platforms.some((p) => p.toLowerCase().includes("mobile"));

  if (isWeb) {
    const primitivesList = REQUIRED_MOTION_PRIMITIVES.join(", ");
    const pkgs =
      params.motionPackages.length > 0
        ? params.motionPackages.join(" + ")
        : "gsap + motion + lenis";
    if (params.isCustomStyle) {
      rules.push(
        isEn
          ? `Web UI & Motion Standard (Mode Bebas / Figma-grade, effect_level="${params.effectLevel}"): build with React Functional Components + TypeScript, Tailwind CSS, 'lucide-react' icons, and shadcn/ui-style components faithfully matching DESIGN.md. Wire ${pkgs} via ${primitivesList} per ${MOTION_BLUEPRINT_RESOURCE_URI} (GSAP + ScrollTrigger word-by-word heading reveals, motion/react whileInView + whileHover on every card/component including micro-hover in calm mode, Lenis smooth scroll when enabled, respecting prefers-reduced-motion; never rely on static data-vk-* attributes alone or root document.querySelectorAll).`
          : `Standar Implementasi UI & Motion Web (Mode Bebas / Setara Figma, effect_level="${params.effectLevel}"): gunakan React Functional Components + TypeScript, Tailwind CSS, ikon 'lucide-react', dan komponen bersih bergaya shadcn/ui yang setia pada DESIGN.md. Pasang stack terpadu ${pkgs} lewat primitif ${primitivesList} sesuai blueprint ${MOTION_BLUEPRINT_RESOURCE_URI} (GSAP + ScrollTrigger judul per kata, motion/react whileInView + whileHover pada setiap card/komponen termasuk micro-hover pada mode calm, Lenis smooth scroll bila aktif, hormati prefers-reduced-motion; jangan hanya menempel atribut data-vk-* statis atau document.querySelectorAll satu kali).`,
      );
    } else {
      rules.push(
        isEn
          ? `Web UI & Motion Standard (${params.styleName} Style Kit, effect_level="${params.effectLevel}"): install and wire ${pkgs} via ${primitivesList} per ${MOTION_BLUEPRINT_RESOURCE_URI} according to context.design.motion_stack.profile (scroll words reveal with GSAP ScrollTrigger, card/button whileInView & hover/press with Motion including micro-hover in calm mode, smooth scroll with Lenis when enabled, respecting prefers-reduced-motion). Preserve authentic ${params.styleName} Style DNA (borders, hard/soft shadows, radius, typography, pattern_css, motion_css) at Figma-grade production quality — do NOT replace Style Kit aesthetics with default shadcn/ui rounded styling.`
          : `Standar UI & Motion Web (Gaya ${params.styleName}, effect_level="${params.effectLevel}"): pasang dan aktifkan ${pkgs} lewat primitif ${primitivesList} sesuai blueprint ${MOTION_BLUEPRINT_RESOURCE_URI} dan parameter context.design.motion_stack.profile (reveal judul per kata GSAP ScrollTrigger, whileInView & hover/press setiap card/komponen Motion termasuk micro-hover pada mode calm, smooth scroll Lenis bila aktif, hormati prefers-reduced-motion). Pertahankan Style DNA asli ${params.styleName} (border, shadow khas, radius, typography, pattern_css, motion_css) setara kualitas Figma — JANGAN menimpa estetika kit dengan styling bawaan shadcn/ui.`,
      );
    }
  }
  if (isMobile) {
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

  if (isWeb && hasWebgl3dStack(params.sandboxDependencies)) {
    rules.push(
      isEn
        ? `3D WebGL & Next.js Production Standard: read ${WEBGL_3D_GUIDE_RESOURCE_URI}. Isolate Three.js scenes inside a "use client" component loaded via next/dynamic(() => import("./Scene3D"), { ssr: false }), copy exported .glb models from assets/<slug>.glb to public/models/<slug>.glb (load via GLTFLoader), clamp pixelRatio <= 2, pause offscreen via IntersectionObserver, respect prefers-reduced-motion with a static fallback, and dispose all geometries/materials/textures/renderer on unmount.`
        : `Standar 3D WebGL & Produksi Next.js: baca ${WEBGL_3D_GUIDE_RESOURCE_URI}. Pisahkan scene Three.js ke komponen "use client" yang dimuat via next/dynamic(() => import("./Scene3D"), { ssr: false }), salin model .glb dari assets/<slug>.glb ke public/models/<slug>.glb (muat lewat GLTFLoader), batasi pixelRatio <= 2, jeda di luar viewport dengan IntersectionObserver, hormati prefers-reduced-motion dengan fallback statis, dan panggil dispose() lengkap pada cleanup.`,
    );
  }

  if (params.htmlOmitted && params.pageKey) {
    rules.push(
      isEn
        ? `HTML for page "${params.pageKey}" exceeds 40 KB and was omitted. Call get_task_design with page_key="${params.pageKey}" to read the full HTML.`
        : `HTML halaman "${params.pageKey}" > 40 KB sehingga tidak disisipkan langsung. Panggil get_task_design dengan page_key="${params.pageKey}" untuk membaca HTML lengkapnya.`,
    );
  }

  if (params.sandboxCodeOmitted && params.pageKey) {
    rules.push(
      isEn
        ? `sandbox_code for page "${params.pageKey}" exceeds 40 KB and was omitted. Call get_task_design with page_key="${params.pageKey}" and include=["html"] to read the full Open Sandbox code.`
        : `sandbox_code halaman "${params.pageKey}" > 40 KB sehingga tidak disisipkan langsung. Panggil get_task_design dengan page_key="${params.pageKey}" dan include=["html"] untuk membaca kode Open Sandbox lengkapnya.`,
    );
  }

  return rules;
}

function platformsIncludesWeb(platforms: readonly string[]): boolean {
  return platforms.includes("web");
}

export function buildFoundationDesignRules(params: {
  language?: string | null;
  platforms?: readonly string[];
  designPlatform?: string;
  isCustomStyle: boolean;
  styleName: string;
  motionPackages: readonly string[];
  hasSharedCss: boolean;
  hasPatternCss: boolean;
  kitCssResourceUri?: string | null;
  referenceCount?: number;
  sandboxDependencies?: Readonly<Record<string, string>> | null;
}): string[] {
  const isEn = params.language === "en";
  const isMobileOnly =
    params.designPlatform === "mobile" ||
    (Boolean(params.platforms?.length) &&
      !platformsIncludesWeb(params.platforms!));
  const pkgs = params.motionPackages.join(", ");
  const extras = [
    params.hasSharedCss ? "shared_css" : null,
    params.hasPatternCss ? "pattern_css" : null,
    !params.isCustomStyle ? "motion_css" : null,
  ]
    .filter(Boolean)
    .join(", ");

  if (isMobileOnly) {
    if (isEn) {
      const mobileOut = [
        `This project uses DesignKit (${params.isCustomStyle ? "Mode Bebas / Figma-grade" : params.styleName}) targeting Mobile. Because this is a foundation/theme setup task, context.design_foundation is attached automatically.`,
        "Translate --vk-* color/spacing/radius tokens and typography into React Native / Expo theme constants and install native UI/motion packages (e.g., lucide-react-native, react-native-reanimated).",
        "Create reusable React Native / Expo layout, button, card, and native transition primitives (respecting system reduced-motion settings) ready for upcoming mobile screens.",
      ];
      if (params.referenceCount && params.referenceCount > 0) {
        mobileOut.push(
          `Inspect the ${params.referenceCount} visual/brief reference(s) via get_task_design include=["references"] while setting up native theme tokens and shell primitives.`,
        );
      }
      return mobileOut;
    }

    const mobileOut = [
      `Project ini memakai DesignKit (${params.isCustomStyle ? "Mode Bebas / Setara Figma" : `Gaya ${params.styleName}`}) untuk target Mobile. Karena ini task setup/fondasi tema, context.design_foundation disertakan otomatis.`,
      "Terjemahkan token warna/spasi/radius --vk-* dan typography ke konstanta tema React Native / Expo serta pasang paket UI/animasi native (misalnya lucide-react-native, react-native-reanimated).",
      "Siapkan primitif shell, tombol, kartu, dan transisi native React Native / Expo yang menghormati pengaturan reduced-motion sistem agar seluruh layar mobile berikutnya konsisten.",
    ];
    if (params.referenceCount && params.referenceCount > 0) {
      mobileOut.push(
        `Tinjau ${params.referenceCount} file referensi visual/brief lewat get_task_design include=["references"] agar token dan tata letak awal selaras dengan arahan referensi.`,
      );
    }
    return mobileOut;
  }

  const primitivesList = REQUIRED_MOTION_PRIMITIVES.join(", ");

  if (isEn) {
    const out = [
      `This project uses DesignKit (${params.isCustomStyle ? "Mode Bebas / Figma-grade" : params.styleName}). Because this is a foundation/theme/shared-UI setup task, context.design_foundation is attached automatically.`,
      `Install animation & icon dependencies (${pkgs}) in package.json, load the configured Google Fonts (typography), and include --vk-* CSS variables${extras ? ` plus ${extras}` : ""} in global styles.`,
      `Read ${MOTION_BLUEPRINT_RESOURCE_URI} and create the shared React StrictMode-safe motion primitives (${primitivesList}) in src/components/motion/ wrapping GSAP + ScrollTrigger, motion/react whileInView + whileHover, Lenis smooth scroll, and prefers-reduced-motion guards so all UI pages & cards inherit unified animations out of the box.`,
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
    if (hasWebgl3dStack(params.sandboxDependencies)) {
      out.push(
        `Read ${WEBGL_3D_GUIDE_RESOURCE_URI} and prepare a "use client" 3D wrapper loaded via next/dynamic(() => import(...), { ssr: false }) plus public/models/ for exported .glb files.`,
      );
    }
    return out;
  }

  const out = [
    `Project ini memakai DesignKit (${params.isCustomStyle ? "Mode Bebas / Setara Figma" : `Gaya ${params.styleName}`}). Karena ini task setup/fondasi/komponen UI, context.design_foundation disertakan otomatis.`,
    `Pasang dependensi animasi (${pkgs}) di package.json, muat Google Fonts sesuai typography, serta pasang variabel CSS --vk-*${extras ? ` beserta ${extras}` : ""} di stylesheet global.`,
    `Baca blueprint ${MOTION_BLUEPRINT_RESOURCE_URI} lalu bangun/pakai 4 primitif motion React StrictMode-safe (${primitivesList}) di src/components/motion/ (GSAP + ScrollTrigger per kata, motion/react whileInView + whileHover pada card/komponen, Lenis smooth scroll, dan guard prefers-reduced-motion) agar seluruh halaman & komponen langsung punya animasi seragam.`,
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
  if (hasWebgl3dStack(params.sandboxDependencies)) {
    out.push(
      `Baca ${WEBGL_3D_GUIDE_RESOURCE_URI} dan siapkan pembungkus scene 3D "use client" dengan next/dynamic(() => import(...), { ssr: false }) serta folder public/models/ untuk aset .glb hasil ekspor.`,
    );
  }
  return out;
}
