import { DESIGN_KIT_ASSETS } from "@/design/kits";
import {
  DESIGN_UI_STYLES,
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { MOTION_EASE_LIBRARY, resolveStyleDna } from "@/design/styles/kit/dna";
import type {
  MotionEaseName,
  MotionEnterKind,
  MotionFocusKind,
  MotionHoverKind,
  MotionPressKind,
  MotionProfile,
  StyleKitSpec,
} from "@/design/styles/kit/types";

export const STYLE_KIT_VERSION = "3.0.0";

function makeMotion(params: {
  fastMs: number;
  baseMs: number;
  slowMs: number;
  easeName: MotionEaseName;
  enter: MotionEnterKind;
  hover: MotionHoverKind;
  press: MotionPressKind;
  focus: MotionFocusKind;
}): MotionProfile {
  return {
    instantMs: 80,
    fastMs: params.fastMs,
    baseMs: params.baseMs,
    slowMs: params.slowMs,
    easeName: params.easeName,
    ease: MOTION_EASE_LIBRARY[params.easeName],
    enter: params.enter,
    hover: params.hover,
    press: params.press,
    focus: params.focus,
  };
}

type BaseSpecInput = Omit<
  StyleKitSpec,
  "dna" | "skinCss" | "asset" | "patterns" | "prefix"
>;

const BASE_STYLE_KIT_SPECS: readonly BaseSpecInput[] = [
  {
    slug: "neo-brutalism",
    dials: { energy: 3, rhythm: 2, motion: 2 },
    iconDialect: "line-bold",
    motion: makeMotion({
      fastMs: 120,
      baseMs: 160,
      slowMs: 240,
      easeName: "snap",
      enter: "slide",
      hover: "offset-pull",
      press: "close-offset",
      focus: "thick-ring",
    }),
    rationale: {
      color:
        "Blok warna primer cerah dipadukan garis tepi tinta tebal menjaga kontras tinggi di setiap komponen.",
      type:
        "Space Grotesk dan Work Sans memisahkan judul tebal dari teks antarmuka yang ringkas dan mudah dipindai.",
      icon:
        "Ikon garis tebal 2.5px berujung kotak selaras dengan border 3px pada kartu dan tombol.",
      depth:
        "Bayangan keras offset tanpa blur membentuk elevasi grafis tegas yang langsung menutup saat ditekan.",
      motion:
        "Gerak snap 160ms mengangkat tombol (-2px,-2px) dan menekannya ke offset bayangan sebagai umpan balik mekanis.",
    },
    signatureBlocks: ["stiker-offset", "bayangan-keras-tanpa-blur"],
  },
  {
    slug: "claymorphism",
    dials: { energy: 2, rhythm: 2, motion: 3 },
    iconDialect: "emboss",
    motion: makeMotion({
      fastMs: 160,
      baseMs: 220,
      slowMs: 320,
      easeName: "soft-spring",
      enter: "scale-in",
      hover: "lift-md",
      press: "scale-97",
      focus: "ring",
    }),
    rationale: {
      color:
        "Warna pastel lembut dihitung menjadi highlight terang dan shade gelap otomatis pada tiap permukaan clay.",
      type:
        "Fredoka dan Nunito menghadirkan bentuk huruf membulat yang ramah dan lega di dalam kartu.",
      icon:
        "Ikon clay padat bergradasi dan kilap ukir menyatu dengan bentuk permukaan menggembung.",
      depth:
        "Satu bayangan luar berwarna plus dua bayangan dalam membentuk volume tiga dimensi seperti tanah liat.",
      motion:
        "Efek lift lembut dan squash ringan menjaga interaksi terasa empuk tanpa getaran berlebih.",
    },
    signatureBlocks: ["bayangan-clay-ganda", "tombol-empuk-3d"],
  },
  {
    slug: "glassmorphism",
    dials: { energy: 2, rhythm: 2, motion: 2 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 200,
      slowMs: 280,
      easeName: "emphasized",
      enter: "rise",
      hover: "border-glow",
      press: "scale-98",
      focus: "ring",
    }),
    rationale: {
      color:
        "Latar gradasi berwarna dan blob lembut memberi kedalaman di balik panel kaca semi-transparan.",
      type:
        "Plus Jakarta Sans dan Inter menjaga teks tetap tajam di atas lapisan kaca buram.",
      icon:
        "Ikon duotone 1.75px berujung bulat berpadu dengan tepi kaca tipis dan efek kilau halus.",
      depth:
        "Backdrop blur 16px dan sorotan tepi atas 1px memisahkan panel kaca dari latar gradien.",
      motion:
        "Transisi 200ms mengangkat panel kaca halus saat disentuh tanpa memindahkan tata letak.",
    },
    signatureBlocks: ["panel-kaca-blur", "latar-gradasi-blob"],
  },
  {
    slug: "liquid-glass",
    dials: { energy: 3, rhythm: 2, motion: 3 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 160,
      baseMs: 220,
      slowMs: 340,
      easeName: "soft-spring",
      enter: "rise",
      hover: "scale-sm",
      press: "scale-98",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Palet es biru, lavender, dan mint transparan membangun pantulan kaca cair yang tenang dan cerah.",
      type:
        "Manrope dan Inter berkerning rapat menjaga keterbacaan bersih di dalam panel kaca berkilau.",
      icon:
        "Ikon garis tipis 1.65px dalam ubin kaca membulat mengikuti kelengkungan permukaan fluid.",
      depth:
        "Blur 22px dengan saturasi 155% dan garis tepi putih 1px menghasilkan efek refleksi cair.",
      motion:
        "Transisi mengalir 220ms dan angkatan tipis memberi respons lembut di setiap kartu dan tombol.",
    },
    signatureBlocks: ["panel-kaca-cair", "sorotan-specular-putih"],
  },
  {
    slug: "maximalism",
    dials: { energy: 3, rhythm: 3, motion: 3 },
    iconDialect: "duotone",
    motion: makeMotion({
      fastMs: 140,
      baseMs: 200,
      slowMs: 300,
      easeName: "soft-spring",
      enter: "scale-in",
      hover: "scale-sm",
      press: "close-offset",
      focus: "double-ring",
    }),
    rationale: {
      color:
        "Paduan warna cerah kuning, pink, sian, dan tinta ungu gelap menciptakan hierarki visual yang ekspresif.",
      type:
        "Bungee sebagai font display berpadu dengan DM Sans agar judul tegas tetap terbaca rapi.",
      icon:
        "Ikon medallion berwarna penuh memberi bobot grafis yang seimbang dengan kartu berbingkai tegas.",
      depth:
        "Bayangan keras bertingkat dua hingga tiga lapis warna membangun efek tumpukan pop yang kuat.",
      motion:
        "Efek tekan 3D menurunkan tombol 4px saat diklik lalu memantul kembali secara responsif.",
    },
    signatureBlocks: ["bayangan-berlapis-pop", "medallion-berwarna"],
  },
  {
    slug: "neumorphism",
    dials: { energy: 1, rhythm: 1, motion: 2 },
    iconDialect: "emboss",
    motion: makeMotion({
      fastMs: 150,
      baseMs: 220,
      slowMs: 300,
      easeName: "emphasized",
      enter: "fade",
      hover: "sink",
      press: "inset",
      focus: "ring",
    }),
    rationale: {
      color:
        "Satu warna permukaan dasar dipadukan aksen warna dan teks kontras untuk menjaga aksesibilitas Soft UI.",
      type:
        "Nunito dan Nunito Sans berujung membulat selaras dengan sudut lembut 18px dan bayangan halus.",
      icon:
        "Ikon garis 2.25px membulat dengan varian emboss dan engrave menyatu dengan permukaan cetakan.",
      depth:
        "Dua bayangan berlawanan terang dan gelap membentuk elemen timbul (raised) serta cekung (inset).",
      motion:
        "Transisi 220ms menekan tombol dari bayangan timbul ke bayangan cekung tanpa geseran kasar.",
    },
    signatureBlocks: ["permukaan-timbul-cekung", "wadah-inset-soft-ui"],
  },
];

export const STYLE_KIT_SPECS: readonly StyleKitSpec[] = BASE_STYLE_KIT_SPECS.map(
  (spec) => {
    const asset = DESIGN_KIT_ASSETS[spec.slug];
    const catalogDef = resolveDesignUiStyleBySlug(spec.slug);
    return {
      ...spec,
      prefix: asset.prefix,
      dna: resolveStyleDna(spec.slug),
      asset,
      patterns: catalogDef.patterns,
      skinCss: `${asset.baseCss}\n${asset.extrasCss}`,
    };
  },
);

const STYLE_KIT_BY_SLUG = new Map<DesignUiStyleSlug, StyleKitSpec>(
  STYLE_KIT_SPECS.map((spec) => [spec.slug, spec]),
);

export function resolveStyleKit(slug: string | null | undefined): StyleKitSpec {
  const catalogDef = resolveDesignUiStyleBySlug(slug);
  return (
    STYLE_KIT_BY_SLUG.get(catalogDef.slug) ??
    STYLE_KIT_BY_SLUG.get(DESIGN_UI_STYLES[0]!.slug)!
  );
}
