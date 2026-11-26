import type { DesignTokens } from "@/design/foundations/catalog";
import { DESIGN_KIT_ASSETS, type KitAssetSlug } from "@/design/kits";
import type {
  DesignBackgroundPatternTone,
  DesignColorMode,
  DesignPagePatternEntry,
  DesignTokensOverride,
} from "@/lib/schemas/design";

export const DESIGN_UI_STYLE_SLUGS = [
  "neo-brutalism",
  "claymorphism",
  "glassmorphism",
  "liquid-glass",
  "maximalism",
  "neumorphism",
] as const;

export type DesignUiStyleSlug = (typeof DESIGN_UI_STYLE_SLUGS)[number];

export const CUSTOM_DESIGN_UI_STYLE_SLUG = "custom" as const;
export type DesignUiStyleSelection =
  | DesignUiStyleSlug
  | typeof CUSTOM_DESIGN_UI_STYLE_SLUG;

export const DESIGN_UI_STYLE_SELECTION_SLUGS = [
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  ...DESIGN_UI_STYLE_SLUGS,
] as const;

export const DEFAULT_DESIGN_UI_STYLE_SLUG: DesignUiStyleSlug = "neo-brutalism";

export function isCustomDesignUiStyle(
  slug: string | null | undefined,
): slug is typeof CUSTOM_DESIGN_UI_STYLE_SLUG {
  return (
    typeof slug === "string" &&
    slug.trim().toLowerCase() === CUSTOM_DESIGN_UI_STYLE_SLUG
  );
}

export function formatDesignUiStyleDisplayName(
  slug: string | null | undefined,
): string {
  if (isCustomDesignUiStyle(slug)) {
    return "Bebas (Arahan & Referensi)";
  }
  const style = resolveDesignUiStyleBySlug(slug);
  return `${style.number}. ${style.name}`;
}

export const CUSTOM_STYLE_NATIVE_LIGHT_TOKENS: DesignTokens = {
  mode: "light",
  color: {
    bg: "#F8FAFC",
    surface: "#FFFFFF",
    surfaceAlt: "#F1F5F9",
    text: "#0F172A",
    muted: "#475569",
    border: "#CBD5E1",
    primary: "#2563EB",
    primaryContrast: "#FFFFFF",
    accent: "#0EA5E9",
    success: "#15803D",
    warning: "#B45309",
    danger: "#B91C1C",
  },
  font: {
    display: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif",
    body: "'Inter', system-ui, sans-serif",
    mono: "'JetBrains Mono', ui-monospace, monospace",
  },
  radius: { sm: 8, md: 12, lg: 16 },
  space: [4, 8, 12, 16, 24, 32, 48, 64],
  shadow: {
    s1: "0 1px 2px rgba(15, 23, 42, 0.06)",
    s2: "0 8px 24px rgba(15, 23, 42, 0.08)",
  },
  text: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 20,
    xl: 24,
    "2xl": 32,
    "3xl": 44,
  },
};

export const CUSTOM_STYLE_NATIVE_DARK_TOKENS: DesignTokens = {
  ...CUSTOM_STYLE_NATIVE_LIGHT_TOKENS,
  mode: "dark",
  color: {
    bg: "#0B1020",
    surface: "#131A2E",
    surfaceAlt: "#19223C",
    text: "#E6EAF5",
    muted: "#94A3B8",
    border: "#2B3654",
    primary: "#38BDF8",
    primaryContrast: "#082F49",
    accent: "#22D3A6",
    success: "#22C55E",
    warning: "#F59E0B",
    danger: "#F87171",
  },
  shadow: {
    s1: "0 1px 3px rgba(0, 0, 0, 0.3)",
    s2: "0 10px 28px rgba(0, 0, 0, 0.42)",
  },
};

export const DESIGN_UI_STYLE_CATEGORIES = [
  "Expressive & Bold",
  "Tactile & Dimensional",
  "Translucent & Fluid",
] as const;

export type DesignUiStyleCategory =
  (typeof DESIGN_UI_STYLE_CATEGORIES)[number];

export interface DesignUiStylePattern {
  id: string;
  label: string;
  cssClass: string;
  description: string;
  previewBackground: string;
  neutralPreviewBackground: string;
  coloredPreviewBackground: string;
}

export interface DesignStyleTokenModifiers {
  forceMode?: "dark" | "light";
  radiusOverride?: { sm: number; md: number; lg: number };
  radiusScale?: number;
  highContrast?: boolean;
  monochrome?: boolean;
  displayFontOverride?: string;
  bodyFontOverride?: string;
  btnRadius: string;
  btnBorder: string;
  btnShadow: string;
  btnShadowHover: string;
  btnHoverTransform: string;
  btnActiveTransform: string;
  cardBorder: string;
  cardShadow: string;
  surfaceTintCss?: string;
  extraCss?: string;
}

export interface DesignUiStyleDefinition {
  number: number;
  slug: KitAssetSlug;
  name: string;
  category: DesignUiStyleCategory;
  cssPrefix: "nb" | "cl" | "gl" | "mx" | "nm";
  fontDisplayName: string;
  googleFontsUrl: string;
  swatches: readonly string[];
  summary: string;
  visualTraits: readonly string[];
  cssRecipe: string;
  buttonRecipe: string;
  antiPatterns: readonly string[];
  nativeTokens: DesignTokens;
  patterns: readonly DesignUiStylePattern[];
  modifiers: DesignStyleTokenModifiers;
}

const DEFAULT_SPACE: DesignTokens["space"] = [4, 8, 12, 16, 24, 32, 48, 64];
const DEFAULT_TEXT: DesignTokens["text"] = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  "2xl": 32,
  "3xl": 44,
};

function patternOption(
  prefix: "nb" | "cl" | "gl" | "mx" | "nm",
  id: string,
  label: string,
  description: string,
  neutralPreviewBackground: string,
  coloredPreviewBackground: string,
): DesignUiStylePattern {
  return {
    id,
    label,
    cssClass: `${prefix}-pattern-${id}`,
    description,
    previewBackground: neutralPreviewBackground,
    neutralPreviewBackground,
    coloredPreviewBackground,
  };
}

const NONE_PATTERN: DesignUiStylePattern = {
  id: "none",
  label: "Polos / Bawaan",
  cssClass: "",
  description: "Latar bawaan asli gaya tanpa pola berulang.",
  previewBackground: "transparent",
  neutralPreviewBackground: "transparent",
  coloredPreviewBackground: "transparent",
};

export const DESIGN_UI_STYLES: readonly DesignUiStyleDefinition[] = [
  {
    number: 1,
    slug: "neo-brutalism",
    name: "Neo Brutalism",
    category: "Expressive & Bold",
    cssPrefix: "nb",
    fontDisplayName: "Space Grotesk",
    googleFontsUrl: DESIGN_KIT_ASSETS["neo-brutalism"].googleFontsUrl,
    swatches: ["#FFD93D", "#FF7AB6", "#6FA8FF", "#161616"],
    summary:
      "Garis tepi 3px tebal, bayangan keras tanpa blur, blok warna primer cerah, dan sudut tajam 0px.",
    visualTraits: [
      "Gunakan kelas resmi nb- (nb-card, nb-btn, nb-input, nb-badge, nb-nav) dengan border 3px solid #161616.",
      "Terapkan bayangan keras offset tanpa blur (3px 3px 0 / 5px 5px 0 / 8px 8px 0) dan latar kertas hangat #FBF9F3.",
      "Jaga kontras teks tinggi di atas blok warna cerah kuning, pink, biru, dan hijau.",
    ],
    cssRecipe:
      ".nb-card { background: var(--nb-surface); border: var(--nb-border); box-shadow: var(--nb-shadow); padding: var(--nb-s5); }",
    buttonRecipe:
      "Tombol nb-btn berborder 3px dengan bayangan keras nb-shadow-sm; hover terangkat (-2px,-2px), active menekan penuh translate(5px,5px).",
    antiPatterns: [
      "Hindari sudut terlalu bulat dan bayangan kabur berblur besar.",
    ],
    nativeTokens: {
      mode: "light",
      color: {
        bg: "#FBF9F3",
        surface: "#FFFFFF",
        surfaceAlt: "#E7E3D8",
        text: "#161616",
        muted: "#4F4B43",
        border: "#161616",
        primary: "#FFD93D",
        primaryContrast: "#161616",
        accent: "#6FA8FF",
        success: "#15803D",
        warning: "#B45309",
        danger: "#B91C1C",
      },
      font: {
        display: '"Space Grotesk", "Archivo Black", system-ui, sans-serif',
        body: '"Work Sans", system-ui, -apple-system, sans-serif',
        mono: '"Space Mono", ui-monospace, monospace',
      },
      radius: { sm: 0, md: 0, lg: 8 },
      space: DEFAULT_SPACE,
      shadow: {
        s1: "3px 3px 0 #161616",
        s2: "5px 5px 0 #161616",
      },
      text: DEFAULT_TEXT,
    },
    patterns: [
      NONE_PATTERN,
      patternOption(
        "nb",
        "dots",
        "Titik",
        "Pola bintik tinta teratur",
        "radial-gradient(#16161644 1.5px, transparent 1.5px) 0 0 / 12px 12px, #FBF9F3",
        "radial-gradient(#161616 1.5px, transparent 1.5px) 0 0 / 12px 12px, #FFD93D",
      ),
      patternOption(
        "nb",
        "grid",
        "Grid",
        "Kotak garis simetris",
        "linear-gradient(#16161622 1.5px, transparent 1.5px), linear-gradient(90deg, #16161622 1.5px, transparent 1.5px) 0 0 / 16px 16px, #FBF9F3",
        "linear-gradient(#FF7AB644 1.5px, transparent 1.5px), linear-gradient(90deg, #6FA8FF44 1.5px, transparent 1.5px) 0 0 / 16px 16px, #FBF9F3",
      ),
      patternOption(
        "nb",
        "stripes",
        "Garis Miring",
        "Garis diagonal kontras",
        "repeating-linear-gradient(45deg, transparent 0 8px, #16161622 8px 16px), #FBF9F3",
        "repeating-linear-gradient(45deg, #FFD93D 0 8px, #161616 8px 16px)",
      ),
      patternOption(
        "nb",
        "checker",
        "Papan Catur",
        "Kotak selang-seling tegas",
        "conic-gradient(#16161622 25%, transparent 0 50%, #16161622 0 75%, transparent 0) 0 0 / 16px 16px, #FBF9F3",
        "conic-gradient(#161616 25%, #FFD93D 0 50%, #161616 0 75%, #FFD93D 0) 0 0 / 16px 16px",
      ),
      patternOption(
        "nb",
        "zigzag",
        "Zigzag",
        "Pola zig-zag geometris",
        "linear-gradient(135deg, #16161622 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, #16161622 25%, transparent 25%) -8px 0 / 16px 16px, #FBF9F3",
        "linear-gradient(135deg, #161616 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, #161616 25%, transparent 25%) -8px 0 / 16px 16px, #FFD93D",
      ),
      patternOption(
        "nb",
        "plus",
        "Bintik Rapat",
        "Titik kontras berjarak seimbang",
        "radial-gradient(circle, #16161633 1.5px, transparent 2px) 0 0 / 12px 12px, #FBF9F3",
        "radial-gradient(circle, #161616 1.5px, transparent 2px) 0 0 / 12px 12px, #6FA8FF",
      ),
      patternOption(
        "nb",
        "lines",
        "Garis Horizontal",
        "Garis lurus berulang",
        "repeating-linear-gradient(0deg, #16161622 0 2px, transparent 2px 9px), #FBF9F3",
        "repeating-linear-gradient(0deg, #161616 0 2px, transparent 2px 9px), #FF7AB6",
      ),
      patternOption(
        "nb",
        "halftone",
        "Halftone",
        "Dot rapat gaya cetak komik",
        "radial-gradient(circle, #16161624 28%, transparent 30%) 0 0 / 10px 10px, #FBF9F3",
        "radial-gradient(circle, #161616 28%, transparent 30%) 0 0 / 10px 10px, #FFD93D",
      ),
      patternOption(
        "nb",
        "waves",
        "Gelombang",
        "Lengkung ombak geometris",
        "radial-gradient(circle at 50% 0, transparent 7px, #16161626 8px 10px, transparent 11px) 0 0 / 18px 10px, #FBF9F3",
        "radial-gradient(circle at 50% 0, transparent 7px, #161616 8px 10px, transparent 11px) 0 0 / 18px 10px, #5EE0A0",
      ),
    ],
    modifiers: {
      radiusOverride: { sm: 0, md: 0, lg: 8 },
      displayFontOverride: '"Space Grotesk", "Archivo Black", system-ui, sans-serif',
      bodyFontOverride: '"Work Sans", system-ui, -apple-system, sans-serif',
      btnRadius: "0px",
      btnBorder: "3px solid var(--vk-color-border)",
      btnShadow: "3px 3px 0 var(--vk-color-border)",
      btnShadowHover: "5px 5px 0 var(--vk-color-border)",
      btnHoverTransform: "translate(-2px, -2px)",
      btnActiveTransform: "translate(3px, 3px)",
      cardBorder: "3px solid var(--vk-color-border)",
      cardShadow: "5px 5px 0 var(--vk-color-border)",
    },
  },

  {
    number: 2,
    slug: "claymorphism",
    name: "Claymorphism",
    category: "Tactile & Dimensional",
    cssPrefix: "cl",
    fontDisplayName: "Fredoka",
    googleFontsUrl: DESIGN_KIT_ASSETS.claymorphism.googleFontsUrl,
    swatches: ["#A99BFF", "#FF9EC7", "#8EC5FF", "#ECE8FA"],
    summary:
      "Permukaan empuk 3D seperti tanah liat: radius besar, 1 bayangan luar berwarna, serta 2 bayangan dalam terang & gelap.",
    visualTraits: [
      "Gunakan kelas resmi cl- (cl-card, cl-btn, cl-input, cl-badge, cl-nav) dengan radius besar 20px-44px.",
      "Terapkan resep bayangan clay: bayangan luar lembut plus inset highlight kiri-atas dan inset gelap kanan-bawah.",
      "Pasangkan huruf Fredoka untuk judul dan Nunito untuk isi agar nuansa ramah terjaga.",
    ],
    cssRecipe:
      ".cl-card { --cl-c: var(--cl-surface); background: var(--cl-c); border-radius: var(--cl-r-card); box-shadow: var(--cl-sh); padding: var(--cl-s5); }",
    buttonRecipe:
      "Tombol cl-btn menggembung beradius 20px tanpa border keras; hover membesar halus, active menekan ke dalam.",
    antiPatterns: [
      "Hindari sudut kotak tajam 0px dan garis border hitam tebal tanpa bayangan dalam.",
    ],
    nativeTokens: {
      mode: "light",
      color: {
        bg: "#ECE8FA",
        surface: "#F5F2FF",
        surfaceAlt: "#FBFAFF",
        text: "#2D2760",
        muted: "#585185",
        border: "#DCD8F0",
        primary: "#A99BFF",
        primaryContrast: "#2D2760",
        accent: "#8EC5FF",
        success: "#15803D",
        warning: "#B45309",
        danger: "#B91C1C",
      },
      font: {
        display: '"Fredoka", "Baloo 2", ui-rounded, system-ui, sans-serif',
        body: '"Nunito", ui-rounded, system-ui, sans-serif',
        mono: '"DM Mono", ui-monospace, monospace',
      },
      radius: { sm: 14, md: 20, lg: 32 },
      space: DEFAULT_SPACE,
      shadow: {
        s1: "4px 6px 12px rgba(58, 42, 153, 0.18), inset -3px -3px 7px rgba(58, 42, 153, 0.14), inset 3px 3px 7px rgba(255, 255, 255, 0.72)",
        s2: "8px 12px 24px rgba(58, 42, 153, 0.22), inset -6px -6px 12px rgba(58, 42, 153, 0.18), inset 6px 6px 12px rgba(255, 255, 255, 0.72)",
      },
      text: DEFAULT_TEXT,
    },
    patterns: [
      NONE_PATTERN,
      patternOption(
        "cl",
        "dots",
        "Titik Lembut",
        "Bintik lembut berjarak lapang",
        "radial-gradient(rgba(45,39,96,0.22) 2px, transparent 2.5px) 0 0 / 12px 12px, #ECE8FA",
        "radial-gradient(rgba(45,39,96,0.26) 2px, transparent 2.5px) 0 0 / 12px 12px, #A99BFF",
      ),
      patternOption(
        "cl",
        "grid",
        "Grid Empuk",
        "Kotak garis pastel",
        "linear-gradient(rgba(45,39,96,0.12) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(45,39,96,0.12) 1.5px, transparent 1.5px) 0 0 / 16px 16px, #ECE8FA",
        "linear-gradient(rgba(255,255,255,0.45) 1.5px, transparent 1.5px), linear-gradient(90deg, rgba(255,255,255,0.45) 1.5px, transparent 1.5px) 0 0 / 16px 16px, #8EC5FF",
      ),
      patternOption(
        "cl",
        "stripes",
        "Pita Diagonal",
        "Garis miring lembut",
        "repeating-linear-gradient(135deg, transparent 0 10px, rgba(45,39,96,0.1) 10px 20px), #ECE8FA",
        "repeating-linear-gradient(135deg, transparent 0 10px, rgba(255,255,255,0.48) 10px 20px), #FF9EC7",
      ),
      patternOption(
        "cl",
        "checker",
        "Catur Pastel",
        "Kotak transparan lembut",
        "conic-gradient(rgba(45,39,96,0.1) 25%, transparent 0 50%, rgba(45,39,96,0.1) 0 75%, transparent 0) 0 0 / 20px 20px, #ECE8FA",
        "conic-gradient(rgba(255,255,255,0.45) 25%, transparent 0 50%, rgba(255,255,255,0.45) 0 75%, transparent 0) 0 0 / 20px 20px, #8EC5FF",
      ),
      patternOption(
        "cl",
        "bubbles",
        "Gelembung",
        "Lingkaran gelembung berkilau",
        "radial-gradient(circle at 25% 30%, rgba(45,39,96,0.12) 0 8px, transparent 9px), radial-gradient(circle at 72% 28%, rgba(45,39,96,0.08) 0 11px, transparent 12px), #ECE8FA",
        "radial-gradient(circle at 25% 30%, rgba(255,255,255,0.6) 0 8px, transparent 9px), radial-gradient(circle at 72% 28%, rgba(255,255,255,0.48) 0 11px, transparent 12px), #7FE3B5",
      ),
      patternOption(
        "cl",
        "waves",
        "Ombak Pastel",
        "Lengkung ombak lembut",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(45,39,96,0.14) 8px 11px, transparent 12px) 0 0 / 18px 10px, #ECE8FA",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(255,255,255,0.52) 8px 11px, transparent 12px) 0 0 / 18px 10px, #FFD97A",
      ),
    ],
    modifiers: {
      radiusOverride: { sm: 14, md: 20, lg: 32 },
      displayFontOverride: '"Fredoka", "Baloo 2", ui-rounded, system-ui, sans-serif',
      bodyFontOverride: '"Nunito", ui-rounded, system-ui, sans-serif',
      btnRadius: "20px",
      btnBorder: "0px solid transparent",
      btnShadow:
        "4px 6px 12px color-mix(in srgb, var(--vk-color-text) 18%, transparent), inset -3px -3px 7px color-mix(in srgb, var(--vk-color-text) 16%, transparent), inset 3px 3px 7px rgba(255,255,255,0.65)",
      btnShadowHover:
        "8px 12px 24px color-mix(in srgb, var(--vk-color-text) 22%, transparent), inset -4px -4px 8px color-mix(in srgb, var(--vk-color-text) 18%, transparent), inset 4px 4px 8px rgba(255,255,255,0.7)",
      btnHoverTransform: "translateY(-2px) scale(1.02)",
      btnActiveTransform: "translateY(1px) scale(0.97)",
      cardBorder: "0px solid transparent",
      cardShadow:
        "8px 12px 24px color-mix(in srgb, var(--vk-color-text) 18%, transparent), inset -6px -6px 12px color-mix(in srgb, var(--vk-color-text) 14%, transparent), inset 6px 6px 12px rgba(255,255,255,0.7)",
    },
  },

  {
    number: 3,
    slug: "glassmorphism",
    name: "Glassmorphism",
    category: "Translucent & Fluid",
    cssPrefix: "gl",
    fontDisplayName: "Plus Jakarta Sans",
    googleFontsUrl: DESIGN_KIT_ASSETS.glassmorphism.googleFontsUrl,
    swatches: ["#3A59DB", "#6B4DE0", "#D63A8E", "#C4D3FF"],
    summary:
      "Panel kaca buram tembus pandang (backdrop-filter blur), tepi tipis terang, sorotan atas, dan latar gradasi berblob.",
    visualTraits: [
      "Gunakan kelas resmi gl- (gl-card, gl-btn, gl-nav, gl-input, gl-badge) di atas latar gradasi berwarna.",
      "Jaga keterbacaan teks dengan menempatkan konten pada panel kaca --gl-glass atau --gl-glass-2 yang kontras.",
      "Gunakan Plus Jakarta Sans untuk judul dan Inter untuk isi serta angka tabular.",
    ],
    cssRecipe:
      ".gl-card { background: var(--gl-glass); border: 1px solid var(--gl-border); border-radius: var(--gl-radius); backdrop-filter: blur(var(--gl-blur)) saturate(1.5); box-shadow: var(--gl-shadow), var(--gl-hi); }",
    buttonRecipe:
      "Tombol gl-btn berkaca semi-transparan atau primer gradasi biru-violet; hover naik 2px dengan bayangan lembut.",
    antiPatterns: [
      "Hindari latar putih polos tanpa warna di belakang kaca karena efek buram tidak akan terlihat.",
    ],
    nativeTokens: {
      mode: "light",
      color: {
        bg: "#C4D3FF",
        surface: "#EEF2FF",
        surfaceAlt: "#E5DDFB",
        text: "#1B2340",
        muted: "#434C6B",
        border: "#FFFFFF",
        primary: "#3A59DB",
        primaryContrast: "#FFFFFF",
        accent: "#6B4DE0",
        success: "#0F8A6B",
        warning: "#A96A00",
        danger: "#CF3A2E",
      },
      font: {
        display: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
        body: '"Inter", system-ui, -apple-system, sans-serif',
        mono: '"JetBrains Mono", ui-monospace, monospace',
      },
      radius: { sm: 12, md: 20, lg: 30 },
      space: DEFAULT_SPACE,
      shadow: {
        s1: "0 4px 16px rgba(40, 50, 140, 0.12)",
        s2: "0 8px 32px rgba(40, 50, 140, 0.18)",
      },
      text: DEFAULT_TEXT,
    },
    patterns: [
      NONE_PATTERN,
      patternOption(
        "gl",
        "dots",
        "Titik Kaca",
        "Bintik halus semi-transparan",
        "radial-gradient(rgba(27,35,64,0.16) 1.5px, transparent 1.6px) 0 0 / 12px 12px, #EEF2FF",
        "radial-gradient(rgba(27,35,64,0.2) 1.5px, transparent 1.6px) 0 0 / 12px 12px, linear-gradient(135deg, #C4D3FF, #FBCFE5)",
      ),
      patternOption(
        "gl",
        "grid",
        "Grid Tipis",
        "Garis kisi transparan",
        "linear-gradient(rgba(27,35,64,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(27,35,64,0.1) 1px, transparent 1px) 0 0 / 14px 14px, #EEF2FF",
        "linear-gradient(rgba(27,35,64,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(27,35,64,0.14) 1px, transparent 1px) 0 0 / 14px 14px, linear-gradient(135deg, #C4D3FF, #DDD0FA)",
      ),
      patternOption(
        "gl",
        "stripes",
        "Garis Kaca",
        "Pita diagonal bening",
        "repeating-linear-gradient(45deg, transparent 0 8px, rgba(27,35,64,0.1) 8px 16px), #EEF2FF",
        "repeating-linear-gradient(45deg, transparent 0 8px, rgba(255,255,255,0.35) 8px 16px), linear-gradient(135deg, #C4D3FF, #FBCFE5)",
      ),
      patternOption(
        "gl",
        "checker",
        "Catur Bening",
        "Kotak silang semi-transparan",
        "conic-gradient(rgba(27,35,64,0.1) 25%, transparent 0 50%, rgba(27,35,64,0.1) 0 75%, transparent 0) 0 0 / 16px 16px, #EEF2FF",
        "conic-gradient(rgba(255,255,255,0.38) 25%, transparent 0 50%, rgba(255,255,255,0.38) 0 75%, transparent 0) 0 0 / 16px 16px, linear-gradient(135deg, #C4D3FF, #DDD0FA)",
      ),
      patternOption(
        "gl",
        "aurora",
        "Aurora",
        "Pendar cahaya biru, pink, dan sian",
        "radial-gradient(circle at 20% 25%, rgba(27,35,64,0.12), transparent 50%), radial-gradient(circle at 80% 75%, rgba(27,35,64,0.08), transparent 50%), #EEF2FF",
        "radial-gradient(circle at 20% 25%, rgba(58,89,219,0.58), transparent 52%), radial-gradient(circle at 80% 75%, rgba(214,58,142,0.52), transparent 52%), #C4D3FF",
      ),
      patternOption(
        "gl",
        "plus",
        "Bintik Rapat",
        "Titik simetris berjarak halus",
        "radial-gradient(circle, rgba(27,35,64,0.22) 1.5px, transparent 2px) 0 0 / 12px 12px, #EEF2FF",
        "radial-gradient(circle, rgba(67,76,107,0.38) 1.5px, transparent 2px) 0 0 / 12px 12px, linear-gradient(135deg, #DDD0FA, #FBCFE5)",
      ),
      patternOption(
        "gl",
        "lines",
        "Garis Lurus",
        "Garis horizontal tipis teratur",
        "repeating-linear-gradient(0deg, rgba(27,35,64,0.12) 0 1px, transparent 1px 8px), #EEF2FF",
        "repeating-linear-gradient(0deg, rgba(255,255,255,0.42) 0 1px, transparent 1px 8px), linear-gradient(135deg, #C4D3FF, #DDD0FA)",
      ),
      patternOption(
        "gl",
        "halftone",
        "Halftone Kaca",
        "Titik bergradasi halus",
        "radial-gradient(circle, rgba(27,35,64,0.14) 28%, transparent 30%) 0 0 / 9px 9px, #EEF2FF",
        "radial-gradient(circle, rgba(27,35,64,0.18) 28%, transparent 30%) 0 0 / 9px 9px, linear-gradient(135deg, #C4D3FF, #FBCFE5)",
      ),
      patternOption(
        "gl",
        "waves",
        "Gelombang Kaca",
        "Lengkung ombak tipis transparan",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(27,35,64,0.14) 8px 9px, transparent 10px) 0 0 / 16px 9px, #EEF2FF",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(255,255,255,0.45) 8px 9px, transparent 10px) 0 0 / 16px 9px, linear-gradient(135deg, #C4D3FF, #FBCFE5)",
      ),
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 20, lg: 30 },
      displayFontOverride: '"Plus Jakarta Sans", "Inter", system-ui, sans-serif',
      bodyFontOverride: '"Inter", system-ui, -apple-system, sans-serif',
      btnRadius: "12px",
      btnBorder: "1px solid rgba(255, 255, 255, 0.65)",
      btnShadow: "0 4px 16px rgba(40, 50, 140, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.75)",
      btnShadowHover: "0 8px 32px rgba(40, 50, 140, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.8)",
      btnHoverTransform: "translateY(-2px)",
      btnActiveTransform: "translateY(0px)",
      cardBorder: "1px solid rgba(255, 255, 255, 0.65)",
      cardShadow: "0 8px 32px rgba(40, 50, 140, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.75)",
      surfaceTintCss:
        "background-image: linear-gradient(135deg, color-mix(in srgb, var(--vk-color-primary) 16%, var(--vk-color-bg)), color-mix(in srgb, var(--vk-color-accent) 18%, var(--vk-color-bg)));",
    },
  },

  {
    number: 4,
    slug: "liquid-glass",
    name: "Liquid Glass / Fluid UI",
    category: "Translucent & Fluid",
    cssPrefix: "nb",
    fontDisplayName: "Manrope",
    googleFontsUrl: DESIGN_KIT_ASSETS["liquid-glass"].googleFontsUrl,
    swatches: ["#A9D8FF", "#D9CCFF", "#B8F0DF", "#17243B"],
    summary:
      "Kaca cair berlapis dengan pantulan specular putih, radius 20px mengalir, saturasi 155%, dan tipografi Manrope jernih.",
    visualTraits: [
      "Memakai struktur kelas nb- yang telah ditimpa penuh menjadi estetika Liquid Glass / Fluid UI (panel kaca blur 22px + saturasi 155%).",
      "Border putih tipis 1px dan highlight inset 1px menciptakan pantulan kaca cair di atas latar es biru-lavender.",
      "Ikon outline halus dengan ujung membulat serta transisi meluncur lembut.",
    ],
    cssRecipe:
      ".nb-card { background: linear-gradient(145deg, rgba(255,255,255,.76), rgba(255,255,255,.38)); border: 1px solid rgba(255,255,255,.82); border-radius: 20px; backdrop-filter: blur(22px) saturate(155%); box-shadow: var(--nb-shadow); }",
    buttonRecipe:
      "Tombol kaca kapsul atau lembut beradius 14px-999px; hover naik lembut dengan pantulan putih lebih terang.",
    antiPatterns: [
      "Hindari border hitam kasar 3px karena tema Liquid Glass mengutamakan tepi kaca bening dan kedalaman cair.",
    ],
    nativeTokens: {
      mode: "light",
      color: {
        bg: "#EAF2FB",
        surface: "#F4F9FF",
        surfaceAlt: "#DCE8F3",
        text: "#17243B",
        muted: "#455670",
        border: "#FFFFFF",
        primary: "#2563EB",
        primaryContrast: "#FFFFFF",
        accent: "#0284C7",
        success: "#0F8A6B",
        warning: "#B45309",
        danger: "#CF3A2E",
      },
      font: {
        display: '"Manrope", "Inter", system-ui, sans-serif',
        body: '"Inter", system-ui, -apple-system, sans-serif',
        mono: '"IBM Plex Mono", ui-monospace, monospace',
      },
      radius: { sm: 16, md: 20, lg: 28 },
      space: DEFAULT_SPACE,
      shadow: {
        s1: "0 4px 14px rgba(40, 75, 115, 0.08), inset 0 1px rgba(255, 255, 255, 0.9)",
        s2: "0 12px 32px rgba(42, 74, 112, 0.12), inset 0 1px rgba(255, 255, 255, 0.9)",
      },
      text: DEFAULT_TEXT,
    },
    patterns: [
      NONE_PATTERN,
      patternOption(
        "nb",
        "dots",
        "Embun Titik",
        "Titik halus di atas kaca biru es",
        "radial-gradient(rgba(23,36,59,0.18) 1.5px, transparent 1.6px) 0 0 / 12px 12px, #EAF2FB",
        "radial-gradient(rgba(23,36,59,0.22) 1.5px, transparent 1.6px) 0 0 / 12px 12px, #A9D8FF",
      ),
      patternOption(
        "nb",
        "grid",
        "Grid Cair",
        "Kisi lembut di atas permukaan bening",
        "linear-gradient(rgba(23,36,59,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(23,36,59,0.12) 1px, transparent 1px) 0 0 / 16px 16px, #EAF2FB",
        "linear-gradient(rgba(255,255,255,0.55) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.55) 1px, transparent 1px) 0 0 / 16px 16px, linear-gradient(135deg, #A9D8FF, #D9CCFF)",
      ),
      patternOption(
        "nb",
        "stripes",
        "Pita Es",
        "Garis diagonal pastel bening",
        "repeating-linear-gradient(45deg, transparent 0 8px, rgba(23,36,59,0.1) 8px 16px), #EAF2FB",
        "repeating-linear-gradient(45deg, rgba(216,237,255,0.92) 0 9px, rgba(229,220,255,0.8) 9px 18px)",
      ),
      patternOption(
        "nb",
        "checker",
        "Catur Kaca",
        "Kotak lembut kontras ringan",
        "conic-gradient(rgba(23,36,59,0.1) 25%, transparent 0 50%, rgba(23,36,59,0.1) 0 75%, transparent 0) 0 0 / 16px 16px, #EAF2FB",
        "conic-gradient(rgba(169,216,255,0.75) 25%, rgba(255,255,255,0.6) 0 50%, rgba(217,204,255,0.75) 0 75%, rgba(255,255,255,0.6) 0) 0 0 / 16px 16px",
      ),
      patternOption(
        "nb",
        "zigzag",
        "Zigzag Kristal",
        "Pola zig-zag cair",
        "linear-gradient(135deg, rgba(23,36,59,0.14) 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, rgba(23,36,59,0.14) 25%, transparent 25%) -8px 0 / 16px 16px, #EAF2FB",
        "linear-gradient(135deg, rgba(255,255,255,0.55) 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, rgba(255,255,255,0.55) 25%, transparent 25%) -8px 0 / 16px 16px, #D8EDFF",
      ),
      patternOption(
        "nb",
        "plus",
        "Titik Langit",
        "Bintik teratur di atas sky pastel",
        "radial-gradient(circle, rgba(23,36,59,0.2) 1.5px, transparent 2px) 0 0 / 12px 12px, #EAF2FB",
        "radial-gradient(circle, rgba(23,36,59,0.26) 1.5px, transparent 2px) 0 0 / 12px 12px, #A9D8FF",
      ),
      patternOption(
        "nb",
        "lines",
        "Garis Cair",
        "Garis horizontal lembut",
        "repeating-linear-gradient(0deg, rgba(23,36,59,0.12) 0 1.5px, transparent 1.5px 9px), #EAF2FB",
        "repeating-linear-gradient(0deg, rgba(255,255,255,0.55) 0 1.5px, transparent 1.5px 9px), #D9CCFF",
      ),
      patternOption(
        "nb",
        "halftone",
        "Halftone Es",
        "Titik lembut di atas biru es",
        "radial-gradient(circle, rgba(23,36,59,0.14) 26%, transparent 28%) 0 0 / 10px 10px, #EAF2FB",
        "radial-gradient(circle, rgba(23,36,59,0.18) 26%, transparent 28%) 0 0 / 10px 10px, #B8F0DF",
      ),
      patternOption(
        "nb",
        "waves",
        "Ombak Mint",
        "Lengkung ombak di atas mint bening",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(23,36,59,0.16) 8px 10px, transparent 11px) 0 0 / 18px 10px, #EAF2FB",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(255,255,255,0.65) 8px 10px, transparent 11px) 0 0 / 18px 10px, #B8F0DF",
      ),
    ],
    modifiers: {
      radiusOverride: { sm: 16, md: 20, lg: 28 },
      displayFontOverride: '"Manrope", "Inter", system-ui, sans-serif',
      bodyFontOverride: '"Inter", system-ui, -apple-system, sans-serif',
      btnRadius: "16px",
      btnBorder: "1px solid rgba(255, 255, 255, 0.85)",
      btnShadow: "0 4px 14px rgba(40, 75, 115, 0.08), inset 0 1px rgba(255, 255, 255, 0.9)",
      btnShadowHover: "0 12px 28px rgba(42, 74, 112, 0.14), inset 0 1px rgba(255, 255, 255, 0.95)",
      btnHoverTransform: "translateY(-2px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "1px solid rgba(255, 255, 255, 0.82)",
      cardShadow: "0 12px 32px rgba(42, 74, 112, 0.12), inset 0 1px rgba(255, 255, 255, 0.95)",
      surfaceTintCss:
        "background-image: radial-gradient(ellipse at 12% 8%, color-mix(in srgb, var(--vk-color-primary) 22%, transparent), transparent 40%), radial-gradient(ellipse at 88% 18%, color-mix(in srgb, var(--vk-color-accent) 22%, transparent), transparent 38%);",
    },
  },

  {
    number: 5,
    slug: "maximalism",
    name: "Maximalism",
    category: "Expressive & Bold",
    cssPrefix: "mx",
    fontDisplayName: "Bungee",
    googleFontsUrl: DESIGN_KIT_ASSETS.maximalism.googleFontsUrl,
    swatches: ["#FFE14D", "#FF4FA3", "#36D6E7", "#21113D"],
    summary:
      "Warna berani berlapis, tipografi display Bungee ekspresif, bayangan bertumpuk multi-warna, dan ikon medallion berwarna.",
    visualTraits: [
      "Gunakan kelas resmi mx- (mx-card, mx-btn, mx-badge, mx-nav, mx-input) dengan tinta ungu gelap #21113D.",
      "Terapkan bayangan keras bertingkat dua hingga tiga lapis warna (pink, cyan, kuning) dan radius 18px.",
      "Padukan judul display Bungee dengan DM Sans agar kepadatan visual tetap terbaca.",
    ],
    cssRecipe:
      ".mx-card { background: var(--mx-surface); border: var(--mx-border); border-radius: var(--mx-radius); box-shadow: var(--mx-shadow); padding: var(--mx-s5); }",
    buttonRecipe:
      "Tombol mx-btn bertepi #21113D dengan bayangan warna ganda; active turun 4px dengan efek tekan 3D.",
    antiPatterns: [
      "Hindari tampilan datar serba abu-abu tanpa lapisan warna atau kontras tipografi display.",
    ],
    nativeTokens: {
      mode: "light",
      color: {
        bg: "#FFF6E8",
        surface: "#FFFFFF",
        surfaceAlt: "#F2D9FF",
        text: "#21113D",
        muted: "#4F3878",
        border: "#21113D",
        primary: "#FFE14D",
        primaryContrast: "#21113D",
        accent: "#FF4FA3",
        success: "#15803D",
        warning: "#B45309",
        danger: "#B91C1C",
      },
      font: {
        display: '"Bungee", "Arial Black", sans-serif',
        body: '"DM Sans", system-ui, -apple-system, sans-serif',
        mono: '"Space Mono", ui-monospace, monospace',
      },
      radius: { sm: 12, md: 18, lg: 28 },
      space: DEFAULT_SPACE,
      shadow: {
        s1: "4px 4px 0 #FF4FA3, 7px 7px 0 #21113D",
        s2: "6px 6px 0 #36D6E7, 10px 10px 0 #21113D",
      },
      text: DEFAULT_TEXT,
    },
    patterns: [
      NONE_PATTERN,
      patternOption(
        "mx",
        "dots",
        "Konfeti Titik",
        "Titik berjarak teratur",
        "radial-gradient(#21113D33 2px, transparent 2px) 0 0 / 12px 12px, #FFF6E8",
        "radial-gradient(#FF4FA3 2px, transparent 2px) 0 0 / 12px 12px, #FFF6E8",
      ),
      patternOption(
        "mx",
        "grid",
        "Grid Neon",
        "Garis kisi penuh energi",
        "linear-gradient(#21113D20 1.5px, transparent 1.5px), linear-gradient(90deg, #21113D20 1.5px, transparent 1.5px) 0 0 / 16px 16px, #FFF6E8",
        "linear-gradient(#A58BFF55 1.5px, transparent 1.5px), linear-gradient(90deg, #36D6E755 1.5px, transparent 1.5px) 0 0 / 16px 16px, #FFF6E8",
      ),
      patternOption(
        "mx",
        "stripes",
        "Pita Pop",
        "Garis miring berirama",
        "repeating-linear-gradient(45deg, transparent 0 8px, #21113D1C 8px 16px), #FFF6E8",
        "repeating-linear-gradient(45deg, #FFE14D 0 7px, #FF4FA3 7px 14px, #36D6E7 14px 21px)",
      ),
      patternOption(
        "mx",
        "checker",
        "Catur Ungu",
        "Kotak geometris kontras",
        "conic-gradient(#21113D1E 25%, transparent 0 50%, #21113D1E 0 75%, transparent 0) 0 0 / 16px 16px, #FFF6E8",
        "conic-gradient(#21113D 25%, #FFFFFF 0 50%, #21113D 0 75%, #FFFFFF 0) 0 0 / 16px 16px",
      ),
      patternOption(
        "mx",
        "zigzag",
        "Zigzag Pop",
        "Zig-zag ritmis berani",
        "linear-gradient(135deg, #21113D20 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, #21113D20 25%, transparent 25%) -8px 0 / 16px 16px, #FFF6E8",
        "linear-gradient(135deg, #21113D 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, #21113D 25%, transparent 25%) -8px 0 / 16px 16px, #FFE14D",
      ),
      patternOption(
        "mx",
        "plus",
        "Bintik Sian",
        "Titik ungu tua rapat",
        "radial-gradient(circle, #21113D28 1.5px, transparent 2px) 0 0 / 12px 12px, #FFF6E8",
        "radial-gradient(circle, #21113D 1.5px, transparent 2px) 0 0 / 12px 12px, #36D6E7",
      ),
      patternOption(
        "mx",
        "lines",
        "Garis Pink",
        "Garis horizontal tegas",
        "repeating-linear-gradient(0deg, #21113D1E 0 2px, transparent 2px 9px), #FFF6E8",
        "repeating-linear-gradient(0deg, #21113D 0 2px, transparent 2px 9px), #FF4FA3",
      ),
      patternOption(
        "mx",
        "halftone",
        "Halftone Kuning",
        "Dot komik rapat",
        "radial-gradient(circle, #21113D24 28%, transparent 30%) 0 0 / 10px 10px, #FFF6E8",
        "radial-gradient(circle, #21113D 28%, transparent 30%) 0 0 / 10px 10px, #FFE14D",
      ),
      patternOption(
        "mx",
        "waves",
        "Ombak Lime",
        "Gelombang penuh gaya",
        "radial-gradient(circle at 50% 0, transparent 7px, #21113D24 8px 10px, transparent 11px) 0 0 / 18px 10px, #FFF6E8",
        "radial-gradient(circle at 50% 0, transparent 7px, #21113D 8px 10px, transparent 11px) 0 0 / 18px 10px, #A7E635",
      ),
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 18, lg: 28 },
      displayFontOverride: '"Bungee", "Arial Black", sans-serif',
      bodyFontOverride: '"DM Sans", system-ui, -apple-system, sans-serif',
      btnRadius: "18px",
      btnBorder: "2px solid var(--vk-color-border)",
      btnShadow: "4px 4px 0 var(--vk-color-accent), 7px 7px 0 var(--vk-color-border)",
      btnShadowHover: "6px 6px 0 var(--vk-color-accent), 9px 9px 0 var(--vk-color-border)",
      btnHoverTransform: "translate(-2px, -2px)",
      btnActiveTransform: "translate(4px, 4px)",
      cardBorder: "2px solid var(--vk-color-border)",
      cardShadow: "6px 6px 0 var(--vk-color-accent), 10px 10px 0 var(--vk-color-border)",
    },
  },

  {
    number: 6,
    slug: "neumorphism",
    name: "Neumorphism",
    category: "Tactile & Dimensional",
    cssPrefix: "nm",
    fontDisplayName: "Nunito",
    googleFontsUrl: DESIGN_KIT_ASSETS.neumorphism.googleFontsUrl,
    swatches: ["#E0E5EC", "#4C6BEA", "#E0538A", "#3D4852"],
    summary:
      "Soft UI dengan satu warna permukaan dasar yang membentuk efek timbul (raised) dan cekung (inset) lewat dua bayangan berlawanan.",
    visualTraits: [
      "Gunakan kelas resmi nm- (nm-card, nm-btn, nm-input, nm-inset, nm-nav) di atas permukaan seragam --nm-bg.",
      "Elemen timbul memakai bayangan ganda terang kiri-atas dan gelap kanan-bawah; input & wadah memakai bayangan inset.",
      "Selalu sertakan teks, ikon, atau aksen warna yang kontras karena bayangan lembut berkontras rendah.",
    ],
    cssRecipe:
      ".nm-card { background: var(--nm-bg); color: var(--nm-fg); border-radius: var(--nm-radius); box-shadow: var(--nm-raised); padding: var(--nm-s5); }",
    buttonRecipe:
      "Tombol nm-btn timbul lunak di permukaan dasar; saat aktif berubah ke bayangan inset cekung tanpa garis keras.",
    antiPatterns: [
      "Hindari border hitam tebal dan hindari hanya mengandalkan bayangan untuk menandai status aktif/error.",
    ],
    nativeTokens: {
      mode: "light",
      color: {
        bg: "#E0E5EC",
        surface: "#E0E5EC",
        surfaceAlt: "#D5DCE6",
        text: "#3D4852",
        muted: "#525E6E",
        border: "#A3B1C6",
        primary: "#4C6BEA",
        primaryContrast: "#FFFFFF",
        accent: "#E0538A",
        success: "#1F9D74",
        warning: "#C98A12",
        danger: "#D6483B",
      },
      font: {
        display: '"Nunito", ui-rounded, system-ui, sans-serif',
        body: '"Nunito Sans", "Nunito", ui-rounded, system-ui, sans-serif',
        mono: '"DM Mono", ui-monospace, monospace',
      },
      radius: { sm: 10, md: 18, lg: 28 },
      space: DEFAULT_SPACE,
      shadow: {
        s1: "4px 4px 8px #A3B1C6, -4px -4px 8px #FFFFFF",
        s2: "8px 8px 16px #A3B1C6, -8px -8px 16px #FFFFFF",
      },
      text: DEFAULT_TEXT,
    },
    patterns: [
      NONE_PATTERN,
      patternOption(
        "nm",
        "dots",
        "Titik Timbul",
        "Bintik bayangan lembut di atas permukaan",
        "radial-gradient(#A3B1C6 1.5px, transparent 1.6px) 0 0 / 12px 12px, #E0E5EC",
        "radial-gradient(#4C6BEA66 1.5px, transparent 1.6px) 0 0 / 12px 12px, #DCE2F3",
      ),
      patternOption(
        "nm",
        "grid",
        "Grid Halus",
        "Kotak garis lembut senada bayangan",
        "linear-gradient(rgba(163,177,198,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(163,177,198,0.45) 1px, transparent 1px) 0 0 / 14px 14px, #E0E5EC",
        "linear-gradient(rgba(76,107,234,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(224,83,138,0.22) 1px, transparent 1px) 0 0 / 14px 14px, #E3E7F2",
      ),
      patternOption(
        "nm",
        "stripes",
        "Garis Miring Soft",
        "Garis miring transparan lembut",
        "repeating-linear-gradient(45deg, transparent 0 8px, rgba(163,177,198,0.45) 8px 16px), #E0E5EC",
        "repeating-linear-gradient(45deg, transparent 0 8px, rgba(224,83,138,0.22) 8px 16px), #ECDFEA",
      ),
      patternOption(
        "nm",
        "checker",
        "Catur Soft",
        "Kotak bayangan lembut selang-seling",
        "conic-gradient(rgba(163,177,198,0.4) 25%, transparent 0 50%, rgba(163,177,198,0.4) 0 75%, transparent 0) 0 0 / 16px 16px, #E0E5EC",
        "conic-gradient(rgba(76,107,234,0.2) 25%, transparent 0 50%, rgba(76,107,234,0.2) 0 75%, transparent 0) 0 0 / 16px 16px, #DAE1F0",
      ),
      patternOption(
        "nm",
        "zigzag",
        "Zigzag Soft",
        "Garis zig-zag lembut",
        "linear-gradient(135deg, rgba(163,177,198,0.42) 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, rgba(163,177,198,0.42) 25%, transparent 25%) -8px 0 / 16px 16px, #E0E5EC",
        "linear-gradient(135deg, rgba(123,95,224,0.24) 25%, transparent 25%) -8px 0 / 16px 16px, linear-gradient(225deg, rgba(123,95,224,0.24) 25%, transparent 25%) -8px 0 / 16px 16px, #E4DFF0",
      ),
      patternOption(
        "nm",
        "plus",
        "Bintik Soft",
        "Titik lembut berjarak seimbang",
        "radial-gradient(circle, #A3B1C6 1.5px, transparent 2px) 0 0 / 12px 12px, #E0E5EC",
        "radial-gradient(circle, #1F9D7466 1.5px, transparent 2px) 0 0 / 12px 12px, #DAE8E6",
      ),
      patternOption(
        "nm",
        "lines",
        "Garis Soft",
        "Garis horizontal tipis bernuansa lunak",
        "repeating-linear-gradient(0deg, rgba(163,177,198,0.45) 0 1.5px, transparent 1.5px 9px), #E0E5EC",
        "repeating-linear-gradient(0deg, rgba(201,138,18,0.24) 0 1.5px, transparent 1.5px 9px), #ECE7DC",
      ),
      patternOption(
        "nm",
        "halftone",
        "Halftone Soft",
        "Dot teratur lembut",
        "radial-gradient(circle, #A3B1C6 26%, transparent 28%) 0 0 / 9px 9px, #E0E5EC",
        "radial-gradient(circle, rgba(224,83,138,0.24) 26%, transparent 28%) 0 0 / 9px 9px, #EBDFE9",
      ),
      patternOption(
        "nm",
        "waves",
        "Ombak Soft",
        "Lengkung ombak halus",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(163,177,198,0.45) 8px 10px, transparent 11px) 0 0 / 18px 10px, #E0E5EC",
        "radial-gradient(circle at 50% 0, transparent 7px, rgba(31,157,116,0.26) 8px 10px, transparent 11px) 0 0 / 18px 10px, #DBEAE7",
      ),
    ],
    modifiers: {
      radiusOverride: { sm: 10, md: 18, lg: 28 },
      displayFontOverride: '"Nunito", ui-rounded, system-ui, sans-serif',
      bodyFontOverride: '"Nunito Sans", "Nunito", ui-rounded, system-ui, sans-serif',
      btnRadius: "18px",
      btnBorder: "0px solid transparent",
      btnShadow: "4px 4px 8px var(--vk-fx-shadow), -4px -4px 8px var(--vk-fx-highlight)",
      btnShadowHover: "6px 6px 12px var(--vk-fx-shadow), -6px -6px 12px var(--vk-fx-highlight)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "0px solid transparent",
      cardShadow: "8px 8px 16px var(--vk-fx-shadow), -8px -8px 16px var(--vk-fx-highlight)",
    },
  },
] as const;

const DESIGN_UI_STYLE_BY_SLUG = new Map<string, DesignUiStyleDefinition>(
  DESIGN_UI_STYLES.map((style) => [style.slug, style]),
);

const LEGACY_STYLE_SLUG_ALIASES: Record<string, DesignUiStyleSlug> = {
  neubrutalism: "neo-brutalism",
  "liquid-glass-fluid": "liquid-glass",
};

export function resolveDesignUiStyleBySlug(
  slug: string | null | undefined,
): DesignUiStyleDefinition {
  const normalized = slug?.trim().toLowerCase() ?? "";
  const mapped = LEGACY_STYLE_SLUG_ALIASES[normalized] ?? normalized;
  return (
    DESIGN_UI_STYLE_BY_SLUG.get(mapped) ??
    DESIGN_UI_STYLE_BY_SLUG.get(DEFAULT_DESIGN_UI_STYLE_SLUG)!
  );
}

export function resolveDesignUiStylePattern(
  slug: string | null | undefined,
  patternId: string | null | undefined,
): DesignUiStylePattern {
  const style = resolveDesignUiStyleBySlug(slug);
  const normalized = patternId?.trim().toLowerCase() ?? "none";
  return (
    style.patterns.find((p) => p.id === normalized) ??
    style.patterns[0] ??
    NONE_PATTERN
  );
}

export interface ResolvedPagePattern {
  pattern: DesignUiStylePattern;
  tone: DesignBackgroundPatternTone;
  source: "page" | "project";
}

export function resolveEffectivePagePattern(params: {
  uiStyle: string | null | undefined;
  tokensOverride?: DesignTokensOverride | null;
  pageKey?: string | null;
}): ResolvedPagePattern {
  if (isCustomDesignUiStyle(params.uiStyle)) {
    return {
      pattern: NONE_PATTERN,
      tone: "neutral",
      source: "project",
    };
  }
  const style = resolveDesignUiStyleBySlug(params.uiStyle);
  const pageEntry =
    params.pageKey && params.tokensOverride?.pageBackgroundPatterns
      ? params.tokensOverride.pageBackgroundPatterns[params.pageKey]
      : undefined;

  if (pageEntry) {
    return {
      pattern: resolveDesignUiStylePattern(style.slug, pageEntry.pattern),
      tone: pageEntry.tone ?? "neutral",
      source: "page",
    };
  }

  return {
    pattern: resolveDesignUiStylePattern(
      style.slug,
      params.tokensOverride?.backgroundPattern,
    ),
    tone: params.tokensOverride?.backgroundPatternTone ?? "neutral",
    source: "project",
  };
}

export function mergePageBackgroundPatternOverride(
  tokensOverride: DesignTokensOverride | null | undefined,
  pageKey: string,
  entry: DesignPagePatternEntry | null,
): DesignTokensOverride {
  const nextPageMap: Record<string, DesignPagePatternEntry> = {
    ...(tokensOverride?.pageBackgroundPatterns ?? {}),
  };
  if (entry) {
    nextPageMap[pageKey] = entry;
  } else {
    delete nextPageMap[pageKey];
  }

  const nextOverride: DesignTokensOverride = {
    ...(tokensOverride ?? {}),
  };
  if (Object.keys(nextPageMap).length > 0) {
    nextOverride.pageBackgroundPatterns = nextPageMap;
  } else {
    delete nextOverride.pageBackgroundPatterns;
  }
  return nextOverride;
}

const DARK_SWATCH_BASE_BY_STYLE: Record<
  DesignUiStyleSlug,
  { bg: string; accent: string; accent2: string }
> = {
  "neo-brutalism": { bg: "#1B1B1F", accent: "#FFD93D", accent2: "#FF7AB6" },
  claymorphism: { bg: "#25223F", accent: "#A99BFF", accent2: "#8EC5FF" },
  glassmorphism: { bg: "#1D1A48", accent: "#8DA2FF", accent2: "#FF86BE" },
  "liquid-glass": { bg: "#0C1525", accent: "#5AA8EE", accent2: "#8CC8FF" },
  maximalism: { bg: "#21113D", accent: "#FFE14D", accent2: "#FF4FA3" },
  neumorphism: { bg: "#292D35", accent: "#7C93FF", accent2: "#FF7FAE" },
};

/**
 * Resolves a single `background` shorthand string for tiny pattern swatches
 * (never emits separate `backgroundSize`) across light & dark modes.
 */
export function resolvePatternSwatchBackground(
  uiStyle: DesignUiStyleSlug | string | null | undefined,
  pattern: DesignUiStylePattern,
  tone: DesignBackgroundPatternTone,
  colorMode: DesignColorMode = "light",
): string {
  if (colorMode !== "dark") {
    return tone === "colored"
      ? pattern.coloredPreviewBackground
      : pattern.neutralPreviewBackground;
  }

  const style = resolveDesignUiStyleBySlug(uiStyle);
  const { bg, accent, accent2 } = DARK_SWATCH_BASE_BY_STYLE[style.slug];
  if (pattern.id === "none") {
    return bg;
  }

  const isColored = tone === "colored";
  const ink = isColored ? accent : "#FFFFFF33";
  const inkSoft = isColored ? `${accent}44` : "#FFFFFF22";
  const surfaceTint = isColored ? `${accent}30` : bg;

  switch (pattern.id) {
    case "dots":
    case "plus":
    case "halftone":
      return `radial-gradient(${ink} 1.6px, transparent 1.6px) 0 0 / 8px 8px, ${surfaceTint}`;
    case "grid":
      return `linear-gradient(${inkSoft} 1px, transparent 1px), linear-gradient(90deg, ${isColored ? `${accent2}44` : "#FFFFFF22"} 1px, transparent 1px) 0 0 / 8px 8px, ${bg}`;
    case "stripes":
      return `repeating-linear-gradient(45deg, ${bg} 0 4px, ${inkSoft} 4px 8px)`;
    case "checker":
      return `conic-gradient(${inkSoft} 25%, ${bg} 0 50%, ${inkSoft} 0 75%, ${bg} 0) 0 0 / 10px 10px`;
    case "zigzag":
      return `linear-gradient(135deg, ${inkSoft} 25%, transparent 25%) -4px 0 / 8px 8px, linear-gradient(225deg, ${inkSoft} 25%, transparent 25%) -4px 0 / 8px 8px, ${bg}`;
    case "lines":
      return `repeating-linear-gradient(0deg, ${inkSoft} 0 1.5px, transparent 1.5px 5px), ${surfaceTint}`;
    case "waves":
    case "bubbles":
      return `radial-gradient(circle at 30% 35%, ${inkSoft} 0 4px, transparent 4.5px), radial-gradient(circle at 75% 65%, ${isColored ? `${accent2}38` : "#FFFFFF24"} 0 3px, transparent 3.5px), ${bg}`;
    case "aurora":
      return `radial-gradient(circle at 20% 25%, ${accent}66, transparent 58%), radial-gradient(circle at 80% 75%, ${accent2}55, transparent 58%), ${bg}`;
    default:
      return bg;
  }
}
