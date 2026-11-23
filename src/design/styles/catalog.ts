export const DESIGN_UI_STYLE_SLUGS = [
  "minimalism",
  "flat-design",
  "flat-2-0",
  "swiss-typographic",
  "skeuomorphism",
  "neumorphism",
  "glassmorphism",
  "claymorphism",
  "liquid-glass",
  "brutalism",
  "neubrutalism",
  "maximalism",
  "retro-y2k",
  "cyberpunk-scifi",
  "vaporwave-synthwave",
  "pixel-art-8bit",
  "bauhaus",
  "bento-grid",
  "material-design",
  "fluent-design",
  "spatial-ui",
  "editorial-magazine",
  "dark-mode",
  "monochromatic",
  "high-contrast",
  "aurora-mesh-gradient",
  "organic-hand-drawn",
  "corporate-memphis",
  "isometric-3d",
  "collage-scrapbook",
  "kinetic-typography",
  "scrollytelling",
  "gamified-ui",
  "generative-ai-adaptive",
  "material-you",
  "terminal",
  "manga",
] as const;

export type DesignUiStyleSlug = (typeof DESIGN_UI_STYLE_SLUGS)[number];

export const DESIGN_UI_STYLE_CATEGORIES = [
  "Clean & Modern",
  "Tactile & Dimensional",
  "Translucent & Fluid",
  "Expressive & Bold",
  "Retro & Futuristic",
  "Layout & Systems",
  "Typographic & Editorial",
  "Tone & Contrast",
  "Craft & Organic",
  "Motion & Narrative",
] as const;

export type DesignUiStyleCategory = (typeof DESIGN_UI_STYLE_CATEGORIES)[number];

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
  slug: DesignUiStyleSlug;
  name: string;
  category: DesignUiStyleCategory;
  summary: string;
  visualTraits: readonly string[];
  cssRecipe: string;
  buttonRecipe: string;
  antiPatterns: readonly string[];
  modifiers: DesignStyleTokenModifiers;
}

export const DESIGN_UI_STYLES: readonly DesignUiStyleDefinition[] = [
  {
    number: 1,
    slug: "minimalism",
    name: "Minimalism",
    category: "Clean & Modern",
    summary:
      "Ruang kosong lega, hierarki tipografi jernih, dan komponen seperlunya tanpa ornamen berlebih.",
    visualTraits: [
      "Maksimalkan whitespace antarbagian (>= var(--vk-space-5)) dan batasi 1-2 warna aksen dari fondasi.",
      "Gunakan kartu berlatar var(--vk-color-surface) dengan border 1px halus var(--vk-color-border).",
      "Prioritaskan kejelasan isi teks dan fokus satu CTA utama per bagian.",
    ],
    cssRecipe:
      ".card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); border-radius: var(--vk-radius-md); padding: var(--vk-space-5); }",
    buttonRecipe:
      "Tombol bersih solid/outline dengan padding lapang, hover bergeser warna atau elevasi tipis, active mengecil halus scale(0.98).",
    antiPatterns: [
      "Hindari bayangan tebal bertumpuk, badge berlebihan, dan dekorasi latar ramai.",
    ],
    modifiers: {
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "1px solid transparent",
      btnShadow: "none",
      btnShadowHover: "0 4px 12px rgba(15, 23, 42, 0.08)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-1)",
    },
  },
  {
    number: 2,
    slug: "flat-design",
    name: "Flat Design",
    category: "Clean & Modern",
    summary:
      "Permukaan 2D murni tanpa bayangan, tanpa gradien, mengandalkan blok warna solid dan ikon tegas.",
    visualTraits: [
      "Nol box-shadow dan nol gradien pada kartu maupun tombol.",
      "Pisahkan elemen memakai blok warna kontras var(--vk-color-surface) vs var(--vk-color-surface-alt).",
      "Gunakan ikon vektor sederhana bertepi tegas dan bentuk geometris rata.",
    ],
    cssRecipe:
      ".card { background: var(--vk-color-surface); border: 2px solid var(--vk-color-border); box-shadow: none; border-radius: var(--vk-radius-sm); }",
    buttonRecipe:
      "Tombol blok warna rata tanpa shadow; hover menggeser kontras latar/teks seketika, active memberi umpan balik tekan cepat.",
    antiPatterns: [
      "Dilarang memakai drop-shadow, bevel, glow, atau backdrop-blur.",
    ],
    modifiers: {
      radiusScale: 0.75,
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "2px solid transparent",
      btnShadow: "none",
      btnShadowHover: "none",
      btnHoverTransform: "none",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "none",
    },
  },
  {
    number: 3,
    slug: "flat-2-0",
    name: "Flat 2.0 (Semi-Flat)",
    category: "Clean & Modern",
    summary:
      "Kesederhanaan flat ditambah bayangan elevasi lembut, radius nyaman, dan sorotan interaktif ringan.",
    visualTraits: [
      "Permukaan bersih dengan shadow mikro halus (var(--vk-shadow-1)) untuk menandai elemen interaktif.",
      "Kartu memakai elevasi bertingkat halus saat di-hover dan radius sedang yang ramah.",
      "Kontras warna jelas untuk membedakan aksi primer, sekunder, dan status.",
    ],
    cssRecipe:
      ".card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); box-shadow: var(--vk-shadow-1); border-radius: var(--vk-radius-md); }",
    buttonRecipe:
      "Tombol semi-flat dengan bayangan halus bawah; hover mengangkat tombol -1px dengan shadow lebih lembut, active memadat ke bawah.",
    antiPatterns: [
      "Hindari bevel 3D berat atau sudut kaku tanpa transisi interaktif.",
    ],
    modifiers: {
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "1px solid rgba(15, 23, 42, 0.08)",
      btnShadow: "0 2px 4px rgba(15, 23, 42, 0.08)",
      btnShadowHover: "0 6px 14px rgba(15, 23, 42, 0.14)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(1px)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-1)",
    },
  },
  {
    number: 4,
    slug: "swiss-typographic",
    name: "Swiss / International Typographic Style",
    category: "Typographic & Editorial",
    summary:
      "Grid modular ketat, tipografi sans-serif besar asimetris, garis pemisah tegas, dan fokus informasi akurat.",
    visualTraits: [
      "Susun halaman dengan grid kolom matematika yang jelas dan garis aturan horizontal/vertikal 1px.",
      "Judul <h1> berukuran besar (var(--vk-text-3xl)) dengan tracking rapat dan rata kiri ketat.",
      "Minimalkan sudut membulat (0-4px) agar terasa presisi seperti poster Swiss.",
    ],
    cssRecipe:
      ".swiss-grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: var(--vk-space-4); border-top: 2px solid var(--vk-color-text); }",
    buttonRecipe:
      "Tombol siku tajam atau radius 2px, label tegas uppercase/semibold, hover membalik warna latar/teks atau menambah underline tebal.",
    antiPatterns: [
      "Hindari radius bulat berlebihan, kartu mengambang tanpa grid, atau ilustrasi acak.",
    ],
    modifiers: {
      radiusOverride: { sm: 2, md: 4, lg: 6 },
      btnRadius: "2px",
      btnBorder: "1px solid var(--vk-color-text)",
      btnShadow: "none",
      btnShadowHover: "none",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(1px)",
      cardBorder: "1px solid var(--vk-color-text)",
      cardShadow: "none",
    },
  },
  {
    number: 5,
    slug: "skeuomorphism",
    name: "Skeuomorphism",
    category: "Tactile & Dimensional",
    summary:
      "Komponen bertekstur taktil menyerupai tombol fisik nyata dengan kilau atas, bezel dalam, dan elevasi dalam.",
    visualTraits: [
      "Beri highlight tipis di sisi atas dan shadow lembut di bawah untuk memberi kesan kedalaman fisik.",
      "Gunakan panel berbingkai ganda (inner highlight + outer border) untuk kontrol dan kartu instrumen.",
      "Indikator dan switch menyerupai tombol tekan fisik yang memuaskan.",
    ],
    cssRecipe:
      ".panel { background: linear-gradient(180deg, var(--vk-color-surface) 0%, var(--vk-color-surface-alt) 100%); border: 1px solid var(--vk-color-border); box-shadow: inset 0 1px 0 rgba(255,255,255,0.6), 0 6px 14px rgba(15,23,42,0.12); }",
    buttonRecipe:
      "Tombol bevel fisik dengan highlight atas inset dan bayangan bawah; hover makin cerah, active tenggelam dengan inset shadow.",
    antiPatterns: [
      "Jangan merender kotak datar tanpa kedalaman atau highlight tepi atas.",
    ],
    modifiers: {
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "1px solid rgba(15, 23, 42, 0.2)",
      btnShadow:
        "inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 3px 6px rgba(15, 23, 42, 0.18)",
      btnShadowHover:
        "inset 0 1px 0 rgba(255, 255, 255, 0.6), 0 5px 12px rgba(15, 23, 42, 0.22)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(2px)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow:
        "inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 8px 20px rgba(15, 23, 42, 0.12)",
    },
  },
  {
    number: 6,
    slug: "neumorphism",
    name: "Neumorphism (Soft UI)",
    category: "Tactile & Dimensional",
    summary:
      "Permukaan menyatu lembut dengan latar melalui dual-shadow terang dan gelap tanpa garis border keras.",
    visualTraits: [
      "Kartu dan kontrol memakai warna latar yang seragam dengan var(--vk-color-surface).",
      "Gunakan dua bayangan berlawanan arah (highlight kiri-atas + shadow kanan-bawah) untuk efek timbul lunak.",
      "Field input atau tab aktif memakai bayangan inset lembut (tenggelam).",
    ],
    cssRecipe:
      ".neu-card { background: var(--vk-color-surface); border: none; border-radius: var(--vk-radius-lg); box-shadow: 6px 6px 14px rgba(15,23,42,0.12), -6px -6px 14px rgba(255,255,255,0.75); }",
    buttonRecipe:
      "Tombol timbul empuk beradius besar; hover menguatkan kontras warna primer, active beralih menjadi inset shadow lembut.",
    antiPatterns: [
      "Hindari border hitam tebal atau sudut tajam 0px; pastikan teks tetap kontras >= 4.5:1.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 18, lg: 26 },
      btnRadius: "14px",
      btnBorder: "1px solid transparent",
      btnShadow:
        "4px 4px 10px rgba(15, 23, 42, 0.14), -4px -4px 10px rgba(255, 255, 255, 0.5)",
      btnShadowHover:
        "6px 6px 14px rgba(15, 23, 42, 0.18), -4px -4px 12px rgba(255, 255, 255, 0.65)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid rgba(255, 255, 255, 0.35)",
      cardShadow:
        "8px 8px 18px rgba(15, 23, 42, 0.1), -6px -6px 16px rgba(255, 255, 255, 0.65)",
    },
  },
  {
    number: 7,
    slug: "glassmorphism",
    name: "Glassmorphism",
    category: "Translucent & Fluid",
    summary:
      "Panel kaca tembus pandang dengan backdrop-filter blur, garis tepi cahaya tipis, dan latar lembut berlapis.",
    visualTraits: [
      "Berikan backdrop-filter: blur(16px) pada kartu, navigasi mengambang, dan panel utama.",
      "Lapisi latar body dengan radial-gradient halus berbasis var(--vk-color-primary) & var(--vk-color-accent).",
      "Beri border semi-transparan terang 1px agar lapisan kaca terlihat terpisah jelas.",
    ],
    cssRecipe:
      ".glass { background: color-mix(in srgb, var(--vk-color-surface) 78%, transparent); backdrop-filter: blur(16px); border: 1px solid color-mix(in srgb, var(--vk-color-primary) 28%, rgba(255,255,255,0.45)); border-radius: var(--vk-radius-lg); }",
    buttonRecipe:
      "Tombol kaca mengilap atau aksen bercahaya lembut; hover menambah saturasi dan tepi cahaya, active menekan halus scale(0.97).",
    antiPatterns: [
      "Jangan menaruh teks kontras rendah di atas latar transparan; jaga keterbacaan teks utama.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 16, lg: 24 },
      btnRadius: "999px",
      btnBorder:
        "1px solid color-mix(in srgb, var(--vk-color-primary) 35%, rgba(255, 255, 255, 0.45))",
      btnShadow: "0 4px 16px rgba(15, 23, 42, 0.14)",
      btnShadowHover: "0 8px 24px rgba(15, 23, 42, 0.2)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder:
        "1px solid color-mix(in srgb, var(--vk-color-border) 72%, rgba(255, 255, 255, 0.5))",
      cardShadow: "0 10px 30px rgba(15, 23, 42, 0.14)",
      surfaceTintCss:
        "background-image: radial-gradient(circle at 12% 14%, color-mix(in srgb, var(--vk-color-primary) 18%, transparent), transparent 44%), radial-gradient(circle at 86% 18%, color-mix(in srgb, var(--vk-color-accent) 16%, transparent), transparent 42%);",
    },
  },
  {
    number: 8,
    slug: "claymorphism",
    name: "Claymorphism",
    category: "Tactile & Dimensional",
    summary:
      "Kartu dan tombol empuk membulat seperti tanah liat 3D dengan highlight dalam dan bayangan lembut melayang.",
    visualTraits: [
      "Gunakan radius besar (18-30px) untuk semua kartu, chip, dan wadah avatar/ikon.",
      "Kombinasikan bayangan luar lembut dengan inner shadow terang di sisi dalam kartu.",
      "Pertahankan jarak antarelemen yang lega agar tiap gumpalan clay terasa menggemaskan namun rapi.",
    ],
    cssRecipe:
      ".clay { background: var(--vk-color-surface); border-radius: 24px; box-shadow: 0 14px 28px rgba(15,23,42,0.12), inset 0 -6px 12px rgba(15,23,42,0.06), inset 0 4px 8px rgba(255,255,255,0.7); }",
    buttonRecipe:
      "Tombol pil tebal empuk dengan inner highlight atas; hover memantul naik -2px, active memadat ke dalam scale(0.96).",
    antiPatterns: [
      "Hindari sudut lancip 0-4px atau garis border tipis kaku.",
    ],
    modifiers: {
      radiusOverride: { sm: 16, md: 22, lg: 30 },
      btnRadius: "999px",
      btnBorder: "2px solid rgba(255, 255, 255, 0.45)",
      btnShadow:
        "0 8px 18px rgba(15, 23, 42, 0.14), inset 0 -3px 6px rgba(15, 23, 42, 0.14), inset 0 3px 6px rgba(255, 255, 255, 0.35)",
      btnShadowHover:
        "0 12px 24px rgba(15, 23, 42, 0.18), inset 0 -2px 4px rgba(15, 23, 42, 0.12)",
      btnHoverTransform: "translateY(-2px)",
      btnActiveTransform: "scale(0.96)",
      cardBorder: "2px solid rgba(255, 255, 255, 0.55)",
      cardShadow:
        "0 14px 28px rgba(15, 23, 42, 0.1), inset 0 -6px 12px rgba(15, 23, 42, 0.05), inset 0 4px 10px rgba(255, 255, 255, 0.7)",
    },
  },
  {
    number: 9,
    slug: "liquid-glass",
    name: "Liquid Glass / Fluid UI",
    category: "Translucent & Fluid",
    summary:
      "Lapisan kaca cair dengan lengkung organik, pantulan specular tinggi, dan transisi meluncur lembut.",
    visualTraits: [
      "Gunakan border-radius besar berbentuk kapsul/kaca melengkung dan backdrop blur tinggi.",
      "Tambahkan kilau tepi specular tipis di sisi atas kartu dan navbar mengambang.",
      "Gunakan transisi cubic-bezier halus untuk hover elemen interaktif.",
    ],
    cssRecipe:
      ".fluid-glass { border-radius: 24px; border: 1px solid rgba(255,255,255,0.38); backdrop-filter: blur(20px) saturate(150%); box-shadow: inset 0 1px 1px rgba(255,255,255,0.6), 0 12px 32px rgba(15,23,42,0.14); }",
    buttonRecipe:
      "Tombol kapsul kaca bening/primari berkilau atas; hover menyala lembut dan melebar tipis, active membal scale(0.97).",
    antiPatterns: [
      "Hindari tepi kotak kaku, grid kasar tanpa sudut lembut, atau warna mati.",
    ],
    modifiers: {
      radiusOverride: { sm: 16, md: 24, lg: 32 },
      btnRadius: "999px",
      btnBorder:
        "1px solid color-mix(in srgb, var(--vk-color-primary) 38%, rgba(255, 255, 255, 0.5))",
      btnShadow:
        "inset 0 1px 1px rgba(255, 255, 255, 0.55), 0 6px 20px rgba(15, 23, 42, 0.15)",
      btnShadowHover:
        "inset 0 1px 2px rgba(255, 255, 255, 0.75), 0 10px 28px rgba(15, 23, 42, 0.22)",
      btnHoverTransform: "translateY(-1px) scale(1.01)",
      btnActiveTransform: "scale(0.97)",
      cardBorder:
        "1px solid color-mix(in srgb, var(--vk-color-primary) 28%, rgba(255, 255, 255, 0.42))",
      cardShadow:
        "inset 0 1px 1px rgba(255, 255, 255, 0.5), 0 14px 36px rgba(15, 23, 42, 0.14)",
      surfaceTintCss:
        "background-image: radial-gradient(ellipse at 20% 0%, color-mix(in srgb, var(--vk-color-primary) 20%, transparent), transparent 52%), radial-gradient(ellipse at 85% 95%, color-mix(in srgb, var(--vk-color-accent) 18%, transparent), transparent 48%);",
    },
  },
  {
    number: 10,
    slug: "brutalism",
    name: "Brutalism",
    category: "Expressive & Bold",
    summary:
      "Estetika mentah tanpa kompromi, garis batas hitam/kontras tajam, sudut 0px, dan tipografi blak-blakan.",
    visualTraits: [
      "Sudut siku tajam 0px di seluruh kartu, tombol, dan input.",
      "Gunakan garis batas tebal 2-3px berwarna teks utama (var(--vk-color-text)) tanpa blur.",
      "Susunan blok tegas berimpitan rapat atau garis pembagi nyata antarseksi.",
    ],
    cssRecipe:
      ".brutal-box { border: 2px solid var(--vk-color-text); border-radius: 0; box-shadow: none; background: var(--vk-color-surface); }",
    buttonRecipe:
      "Tombol kotak siku 0px berborder 2px; hover membalik warna instan dengan aksen keras, active menggeser blok 2px.",
    antiPatterns: [
      "Dilarang memakai sudut membulat lembut, drop-shadow kabur, atau gradien pastel.",
    ],
    modifiers: {
      radiusOverride: { sm: 0, md: 0, lg: 0 },
      btnRadius: "0px",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "none",
      btnShadowHover: "3px 3px 0 var(--vk-color-text)",
      btnHoverTransform: "translate(-1px, -1px)",
      btnActiveTransform: "translate(2px, 2px)",
      cardBorder: "2px solid var(--vk-color-text)",
      cardShadow: "none",
    },
  },
  {
    number: 11,
    slug: "neubrutalism",
    name: "Neubrutalism",
    category: "Expressive & Bold",
    summary:
      "Paduan warna cerah modern dengan border tebal 2px dan offset hard-shadow solid tanpa blur.",
    visualTraits: [
      "Terapkan border 2px solid var(--vk-color-text) serta hard shadow 4px 4px 0 var(--vk-color-text) di kartu.",
      "Pakai sudut kecil tegas (4-8px) dan warna aksen berani dari fondasi pilihan.",
      "Badge, tag, dan header tabel dibuat tegas berbingkai hitam/teks utama.",
    ],
    cssRecipe:
      ".neubrutal-card { background: var(--vk-color-surface); border: 2px solid var(--vk-color-text); border-radius: var(--vk-radius-sm); box-shadow: 4px 4px 0 var(--vk-color-text); }",
    buttonRecipe:
      "Tombol berborder tebal 2px + hard offset shadow 3px 3px 0; hover naik (-2px, -2px), active menekan shadow habis ke 0px.",
    antiPatterns: [
      "Hindari bayangan blur lembut atau border 1px abu-abu pudar.",
    ],
    modifiers: {
      radiusOverride: { sm: 4, md: 6, lg: 8 },
      btnRadius: "6px",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "3px 3px 0 var(--vk-color-text)",
      btnShadowHover: "5px 5px 0 var(--vk-color-text)",
      btnHoverTransform: "translate(-2px, -2px)",
      btnActiveTransform: "translate(3px, 3px)",
      cardBorder: "2px solid var(--vk-color-text)",
      cardShadow: "4px 4px 0 var(--vk-color-text)",
    },
  },
  {
    number: 12,
    slug: "maximalism",
    name: "Maximalism",
    category: "Expressive & Bold",
    summary:
      "Komposisi kaya informasi dan visual berlapis, memadukan warna primer/aksen berani, badge kaya, dan tipografi ekspresif.",
    visualTraits: [
      "Manfaatkan kepadatan visual terkurasi: kartu sorotan multi-lapis, pita status, dan angka besar.",
      "Padukan warna primary dan accent fondasi secara berani pada header, tag, dan blok highlight.",
      "Berikan kontras kuat antara blok judul display dan kartu metrik padat.",
    ],
    cssRecipe:
      ".max-card { border: 2px solid var(--vk-color-primary); border-radius: var(--vk-radius-md); box-shadow: 0 10px 24px rgba(15,23,42,0.14); }",
    buttonRecipe:
      "Tombol tebal beraksen ganda (border aksen + bayangan nyata); hover membesar ringan, active menekan tegas.",
    antiPatterns: [
      "Hindari halaman kosong terlalu polos atau monokrom tanpa dinamika aksen.",
    ],
    modifiers: {
      btnRadius: "var(--vk-radius-md)",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "0 4px 14px rgba(15, 23, 42, 0.18)",
      btnShadowHover: "0 8px 20px rgba(15, 23, 42, 0.24)",
      btnHoverTransform: "translateY(-2px) scale(1.02)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "2px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-2)",
      surfaceTintCss:
        "background-image: radial-gradient(circle at 90% 10%, color-mix(in srgb, var(--vk-color-accent) 16%, transparent), transparent 38%), radial-gradient(circle at 10% 85%, color-mix(in srgb, var(--vk-color-primary) 16%, transparent), transparent 38%);",
    },
  },
  {
    number: 13,
    slug: "retro-y2k",
    name: "Retro / Y2K Aesthetic",
    category: "Retro & Futuristic",
    summary:
      "Nuansa awal tahun 2000 dengan efek krom/bevel mengilap, kapsul mengkilat, dan tata letak portal ikonik.",
    visualTraits: [
      "Gunakan gradien metalik halus, bezel ganda, dan label monospace bergaya portal retro.",
      "Tombol kapsul atau kotak berpinggir perak/border 2px yang terasa klik-able.",
      "Tambahkan blok status mini bergaya bar sistem retro di header.",
    ],
    cssRecipe:
      ".y2k-panel { background: linear-gradient(180deg, var(--vk-color-surface) 0%, var(--vk-color-surface-alt) 100%); border: 2px solid var(--vk-color-border); border-radius: 16px; box-shadow: inset 0 2px 0 rgba(255,255,255,0.8), 0 6px 16px rgba(15,23,42,0.14); }",
    buttonRecipe:
      "Tombol kapsul/pil berbevel krom dengan kilau atas; hover mencerahkan gradien, active membalik kilau inset.",
    antiPatterns: [
      "Hindari gaya datar polos tanpa bingkai bevel atau label status retro.",
    ],
    modifiers: {
      radiusOverride: { sm: 10, md: 16, lg: 24 },
      btnRadius: "999px",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow:
        "inset 0 2px 0 rgba(255, 255, 255, 0.65), 0 4px 10px rgba(15, 23, 42, 0.2)",
      btnShadowHover:
        "inset 0 2px 0 rgba(255, 255, 255, 0.8), 0 6px 14px rgba(15, 23, 42, 0.25)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(1px)",
      cardBorder: "2px solid var(--vk-color-border)",
      cardShadow:
        "inset 0 2px 0 rgba(255, 255, 255, 0.7), 0 8px 18px rgba(15, 23, 42, 0.12)",
    },
  },
  {
    number: 14,
    slug: "cyberpunk-scifi",
    name: "Cyberpunk / Sci-Fi UI",
    category: "Retro & Futuristic",
    summary:
      "Antarmuka HUD futuristik bernuansa gelap dengan garis neon terukur, angka monospace, dan panel teknis bersudut tajam.",
    visualTraits: [
      "Gunakan mode gelap kontras tinggi dengan garis bingkai tipis menyala memakai var(--vk-color-primary).",
      "Tampilkan data/angka metrik dengan var(--vk-font-mono) dan aksen sudut HUD bersih.",
      "Jaga kontras teks utama tetap tajam agar data operasional mudah dibaca cepat.",
    ],
    cssRecipe:
      ".hud-card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-primary); border-radius: 2px; box-shadow: 0 0 18px color-mix(in srgb, var(--vk-color-primary) 24%, transparent); }",
    buttonRecipe:
      "Tombol HUD bersudut tajam dengan border bercahaya; hover menguatkan neon glow terukur, active menggeser tegas.",
    antiPatterns: [
      "Jangan gunakan teks neon pudar di atas latar terang atau sudut kapsul terlalu lembut.",
    ],
    modifiers: {
      forceMode: "dark",
      radiusOverride: { sm: 2, md: 4, lg: 6 },
      btnRadius: "2px",
      btnBorder: "1px solid var(--vk-color-primary)",
      btnShadow: "0 0 12px color-mix(in srgb, var(--vk-color-primary) 34%, transparent)",
      btnShadowHover: "0 0 22px color-mix(in srgb, var(--vk-color-primary) 54%, transparent)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 0 18px color-mix(in srgb, var(--vk-color-primary) 18%, transparent)",
      surfaceTintCss:
        "background-image: linear-gradient(color-mix(in srgb, var(--vk-color-primary) 10%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--vk-color-accent) 10%, transparent) 1px, transparent 1px); background-size: 28px 28px;",
    },
  },
  {
    number: 15,
    slug: "vaporwave-synthwave",
    name: "Vaporwave / Synthwave UI",
    category: "Retro & Futuristic",
    summary:
      "Atmosfer senja retro-futuristik gelap dengan garis grid perspektif, highlight magenta/cyan, dan nuansa 80-an.",
    visualTraits: [
      "Permukaan gelap keunguan/malam dipadukan sorotan warna aksen senja dan border berpendar halus.",
      "Judul utama bertumpu pada kontras besar dengan subjudul monospace atau retro serif.",
      "Gunakan gradien aksen terkendali pada banner hero dan CTA primer.",
    ],
    cssRecipe:
      ".synth-card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-accent); border-radius: 6px; box-shadow: 0 6px 24px color-mix(in srgb, var(--vk-color-accent) 26%, transparent); }",
    buttonRecipe:
      "Tombol retro neon berbingkai aksen tajam; hover menyala terang dengan elevasi naik, active menekan cepat.",
    antiPatterns: [
      "Hindari latar putih klinis atau kartu datar abu-abu polos.",
    ],
    modifiers: {
      forceMode: "dark",
      radiusOverride: { sm: 4, md: 8, lg: 12 },
      btnRadius: "6px",
      btnBorder: "1px solid var(--vk-color-accent)",
      btnShadow: "0 0 14px color-mix(in srgb, var(--vk-color-accent) 36%, transparent)",
      btnShadowHover: "0 0 24px color-mix(in srgb, var(--vk-color-primary) 48%, transparent)",
      btnHoverTransform: "translateY(-2px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 8px 24px color-mix(in srgb, var(--vk-color-accent) 24%, transparent)",
      surfaceTintCss:
        "background-image: linear-gradient(180deg, color-mix(in srgb, var(--vk-color-primary) 16%, transparent) 0%, transparent 45%), linear-gradient(color-mix(in srgb, var(--vk-color-accent) 10%, transparent) 1px, transparent 1px); background-size: 100% 100%, 100% 24px;",
    },
  },
  {
    number: 16,
    slug: "pixel-art-8bit",
    name: "Pixel Art / 8-Bit UI",
    category: "Retro & Futuristic",
    summary:
      "Antarmuka gim retro 8-bit dengan sudut kotak 0px mutlak, border pixel bertingkat, dan font monospace tegas.",
    visualTraits: [
      "Seluruh border-radius wajib 0px dan bayangan memakai offset step tanpa blur (3px 3px 0).",
      "Gunakan var(--vk-font-mono) pada heading/label/angka agar terasa seperti dialog RPG klasik.",
      "Kartu dan bar progres dibuat bersegmen kotak tegas.",
    ],
    cssRecipe:
      ".pixel-box { border: 3px solid var(--vk-color-text); border-radius: 0; box-shadow: 4px 4px 0 var(--vk-color-text); font-family: var(--vk-font-mono); }",
    buttonRecipe:
      "Tombol RPG 8-bit bersudut 0px berborder 3px + shadow pixel; hover mengangkat 1 langkah pixel, active menekan rata.",
    antiPatterns: [
      "Dilarang memakai sudut membulat (>0px), blur, atau font melengkung tipis.",
    ],
    modifiers: {
      radiusOverride: { sm: 0, md: 0, lg: 0 },
      displayFontOverride: "'JetBrains Mono', ui-monospace, monospace",
      btnRadius: "0px",
      btnBorder: "3px solid var(--vk-color-text)",
      btnShadow: "3px 3px 0 var(--vk-color-text)",
      btnShadowHover: "5px 5px 0 var(--vk-color-text)",
      btnHoverTransform: "translate(-2px, -2px)",
      btnActiveTransform: "translate(3px, 3px)",
      cardBorder: "3px solid var(--vk-color-text)",
      cardShadow: "4px 4px 0 var(--vk-color-text)",
    },
  },
  {
    number: 17,
    slug: "bauhaus",
    name: "Bauhaus UI",
    category: "Typographic & Editorial",
    summary:
      "Komposisi bentuk geometris murni (lingkaran, kotak, garis tegas), kontras primer kuat, dan grid seimbang.",
    visualTraits: [
      "Padukan blok kotak siku tegas dengan elemen pil/lingkaran aksen yang kontras secara geometris.",
      "Gunakan garis pembagi solid var(--vk-color-text) untuk struktur header, kartu, dan footer.",
      "Beri bobot judul geometris jelas dan keseimbangan simetris-asimetris bersih.",
    ],
    cssRecipe:
      ".bauhaus-card { border: 2px solid var(--vk-color-text); border-radius: 0; background: var(--vk-color-surface); }",
    buttonRecipe:
      "Tombol geometris murni (pil penuh atau kotak murni berborder 2px); hover menukar warna tegas, active menekankan pergeseran posisi.",
    antiPatterns: [
      "Hindari bayangan blur acak, sudut tanggung tidak konsisten, atau gradien lembut.",
    ],
    modifiers: {
      radiusOverride: { sm: 0, md: 0, lg: 16 },
      btnRadius: "999px",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "none",
      btnShadowHover: "3px 3px 0 var(--vk-color-accent)",
      btnHoverTransform: "translate(-1px, -1px)",
      btnActiveTransform: "translate(1px, 1px)",
      cardBorder: "2px solid var(--vk-color-text)",
      cardShadow: "none",
    },
  },
  {
    number: 18,
    slug: "bento-grid",
    name: "Bento Grid UI",
    category: "Layout & Systems",
    summary:
      "Tata letak ubin modular berbagai ukuran (1x1, 2x1, 2x2) rapi dengan sudut membulat seragam dan hierarki visual jelas.",
    visualTraits: [
      "Susun konten utama ke dalam grid ubin Bento dengan variasi span kolom/baris (2x1, 1x1, 1x2).",
      "Setiap ubin memiliki radius besar konsisten, padding lapang, dan 1 fokus metrik atau aksi.",
      "Gunakan perbedaan halus var(--vk-color-surface) vs var(--vk-color-surface-alt) antarubin.",
    ],
    cssRecipe:
      ".bento-grid { display: grid; grid-template-columns: repeat(12, 1fr); gap: var(--vk-space-4); } .bento-tile { border-radius: var(--vk-radius-lg); border: 1px solid var(--vk-color-border); background: var(--vk-color-surface); }",
    buttonRecipe:
      "Tombol kapsul atau membulat bersih di dalam ubin; hover mengangkat elevasi lembut, active menekan scale(0.97).",
    antiPatterns: [
      "Jangan menumpuk seluruh isi sebagai daftar 1 kolom polos atau ubin bersudut beda-beda.",
    ],
    modifiers: {
      radiusOverride: { sm: 10, md: 16, lg: 22 },
      btnRadius: "10px",
      btnBorder: "1px solid transparent",
      btnShadow: "0 2px 6px rgba(15, 23, 42, 0.08)",
      btnShadowHover: "0 6px 16px rgba(15, 23, 42, 0.14)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-1)",
    },
  },
  {
    number: 19,
    slug: "material-design",
    name: "Material Design",
    category: "Layout & Systems",
    summary:
      "Sistem permukaan bertingkat Material 3 dengan elevasi jelas, tombol pil penuh, dan umpan balik state berlapis.",
    visualTraits: [
      "Pisahkan lapisan UI memakai perbedaan permukaan tonal (surface vs surface-alt) dan elevasi shadow.",
      "Tombol aksi utama berbentuk kapsul penuh dan FAB/kartu memiliki radius besar yang ramah.",
      "Label kontrol, chip filter, dan tab memiliki indikator aktif yang tegas.",
    ],
    cssRecipe:
      ".m3-card { background: var(--vk-color-surface); border-radius: 16px; border: 1px solid var(--vk-color-border); box-shadow: 0 2px 8px rgba(15,23,42,0.08); }",
    buttonRecipe:
      "Tombol kapsul M3 (rounded-full); hover menaikkan level elevasi shadow, active merapat cepat dengan umpan balik kontras.",
    antiPatterns: [
      "Hindari kontrol tanpa perbedaan level elevasi atau sudut tajam tidak konsisten.",
    ],
    modifiers: {
      radiusOverride: { sm: 10, md: 16, lg: 24 },
      btnRadius: "999px",
      btnBorder: "1px solid transparent",
      btnShadow: "0 2px 6px rgba(15, 23, 42, 0.14)",
      btnShadowHover: "0 6px 14px rgba(15, 23, 42, 0.2)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 2px 8px rgba(15, 23, 42, 0.08)",
    },
  },
  {
    number: 20,
    slug: "fluent-design",
    name: "Fluent Design",
    category: "Layout & Systems",
    summary:
      "Desain permukaan akrilik halus dengan highlight tepi tipis, radius presisi, dan kejelasan fokus produktivitas.",
    visualTraits: [
      "Panel navigasi & kartu memakai lapisan acrylic/mica ringan dengan border halus 1px.",
      "Gunakan radius konsisten 8px-12px dan indikator garis aksen kecil pada tab/menu aktif.",
      "Pertahankan kepadatan informasi rapi ala aplikasi produktivitas desktop & web modern.",
    ],
    cssRecipe:
      ".fluent-panel { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); border-radius: 10px; box-shadow: 0 4px 16px rgba(15,23,42,0.08); }",
    buttonRecipe:
      "Tombol rapi bersudut 8px dengan bingkai bawah mikro; hover menyalakan reveal border tipis, active scale(0.98).",
    antiPatterns: [
      "Hindari ornamen mencolok yang mengalihkan perhatian dari struktur navigasi kerja.",
    ],
    modifiers: {
      radiusOverride: { sm: 6, md: 10, lg: 14 },
      btnRadius: "6px",
      btnBorder: "1px solid rgba(15, 23, 42, 0.12)",
      btnShadow: "0 1px 3px rgba(15, 23, 42, 0.08)",
      btnShadowHover: "0 4px 12px rgba(15, 23, 42, 0.14)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 4px 16px rgba(15, 23, 42, 0.08)",
    },
  },
  {
    number: 21,
    slug: "spatial-ui",
    name: "Spatial UI",
    category: "Translucent & Fluid",
    summary:
      "Jendela kaca mengambang berlapis di kedalaman Z, bilah kontrol melayang berbentuk kapsul, dan sorotan cahaya tepi.",
    visualTraits: [
      "Bungkus panel utama seperti window kaca mengambang dengan sudut besar (24-32px) dan shadow luas lembut.",
      "Toolbar atau tab kontrol melayang terpisah (floating pill bar) di atas/bawah area konten.",
      "Berikan tepi highlight cahaya halus di sekeliling window dan kartu aktif.",
    ],
    cssRecipe:
      ".spatial-window { border-radius: 28px; backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.34); box-shadow: 0 20px 48px rgba(15,23,42,0.18), inset 0 1px 0 rgba(255,255,255,0.55); }",
    buttonRecipe:
      "Tombol kapsul melayang dengan hover cahaya membesar dan elevasi naik halus; active memantul scale(0.96).",
    antiPatterns: [
      "Hindari layout kotak menempel penuh ke tepi tanpa kesan ruang kedalaman.",
    ],
    modifiers: {
      radiusOverride: { sm: 16, md: 24, lg: 32 },
      btnRadius: "999px",
      btnBorder: "1px solid rgba(255, 255, 255, 0.35)",
      btnShadow: "0 4px 14px rgba(15, 23, 42, 0.16)",
      btnShadowHover: "0 8px 22px rgba(15, 23, 42, 0.24)",
      btnHoverTransform: "translateY(-1px) scale(1.02)",
      btnActiveTransform: "scale(0.96)",
      cardBorder: "1px solid rgba(255, 255, 255, 0.32)",
      cardShadow: "0 18px 44px rgba(15, 23, 42, 0.16)",
      surfaceTintCss:
        "background-image: radial-gradient(circle at 50% 15%, color-mix(in srgb, var(--vk-color-primary) 16%, transparent), transparent 55%), radial-gradient(circle at 80% 85%, color-mix(in srgb, var(--vk-color-accent) 12%, transparent), transparent 45%);",
    },
  },
  {
    number: 22,
    slug: "editorial-magazine",
    name: "Editorial / Magazine Style",
    category: "Typographic & Editorial",
    summary:
      "Ritme baca majalah premium dengan judul display bertingkat kuat, garis aturan tipis, dan kolom teks lapang.",
    visualTraits: [
      "Pakai var(--vk-font-display) berukuran besar untuk judul artikel/hero dan var(--vk-font-body) nyaman untuk isi.",
      "Gunakan garis tipis pemisah (border-top / border-bottom 1px) daripada kartu kotak berat.",
      "Terapkan penomoran atau kicker kategori ringkas di atas judul utama.",
    ],
    cssRecipe:
      ".editorial-section { border-top: 1px solid var(--vk-color-text); padding-top: var(--vk-space-5); } .editorial-kicker { text-transform: uppercase; letter-spacing: 0.08em; font-size: var(--vk-text-xs); }",
    buttonRecipe:
      "Tombol bersudut tajam/kecil bergaya cetak editorial atau pill minimalis dengan border tipis; hover memberi pergeseran kontras elegan.",
    antiPatterns: [
      "Jangan menjejali kotak mengilap atau shadow berat ala aplikasi game.",
    ],
    modifiers: {
      radiusOverride: { sm: 2, md: 4, lg: 8 },
      btnRadius: "4px",
      btnBorder: "1px solid var(--vk-color-text)",
      btnShadow: "none",
      btnShadowHover: "0 3px 10px rgba(15, 23, 42, 0.12)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "none",
    },
  },
  {
    number: 23,
    slug: "dark-mode",
    name: "Dark Mode UI",
    category: "Tone & Contrast",
    summary:
      "Permukaan gelap berlapis lembut yang nyaman di mata dengan aksen terukur dari fondasi dan kontras teks tajam.",
    visualTraits: [
      "Selalu render latar dan permukaan kartu dalam mode gelap bertingkat tanpa putih menyilaukan.",
      "Bedakan elevasi kartu dengan kecerahan latar permukaan bertahap dan border tipis halus.",
      "Pastikan warna primary/accent fondasi tetap menjaga kontras teks tombol >= 4.5:1.",
    ],
    cssRecipe:
      ".dark-card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); color: var(--vk-color-text); border-radius: var(--vk-radius-md); }",
    buttonRecipe:
      "Tombol terang-kontras memakai warna primary fondasi; hover mencerahkan tipis atau memberi cincin halus, active mengecil 0.98.",
    antiPatterns: [
      "Dilarang memakai latar putih polos (#FFFFFF) untuk permukaan body atau kartu utama.",
    ],
    modifiers: {
      forceMode: "dark",
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "1px solid rgba(255, 255, 255, 0.14)",
      btnShadow: "0 2px 10px rgba(0, 0, 0, 0.35)",
      btnShadowHover: "0 6px 18px rgba(0, 0, 0, 0.48)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 8px 24px rgba(0, 0, 0, 0.4)",
    },
  },
  {
    number: 24,
    slug: "monochromatic",
    name: "Monochromatic UI",
    category: "Tone & Contrast",
    summary:
      "Satu keluarga warna tunggal dari gelap ke terang di seluruh layar, memisahkan hierarki lewat gradasi tonal dan ketebalan huruf.",
    visualTraits: [
      "Seragamkan aksen sekunder dan primer ke satu hue utama fondasi agar terasa kohesif total.",
      "Pisahkan kartu, tabel, dan sidebar menggunakan tingkat terang/gelap tonal serta garis batas bersih.",
      "Andalkan ukuran font, bobot font (400 vs 700), dan ruang kosong untuk menuntun mata.",
    ],
    cssRecipe:
      ".mono-card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); border-radius: var(--vk-radius-md); }",
    buttonRecipe:
      "Tombol solid tonal primer atau outline monokrom; hover membalik atau memperdalam saturasi satu nada, active menekan halus.",
    antiPatterns: [
      "Hindari mencampur banyak warna aksen pelangi yang memecah kesatuan nada.",
    ],
    modifiers: {
      monochrome: true,
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "1px solid var(--vk-color-primary)",
      btnShadow: "none",
      btnShadowHover: "0 4px 12px rgba(15, 23, 42, 0.14)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.98)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-1)",
    },
  },
  {
    number: 25,
    slug: "high-contrast",
    name: "High-Contrast UI",
    category: "Tone & Contrast",
    summary:
      "Keterbacaan ekstrem dengan kontras warna maksimal, border nyata di setiap kontrol interaktif, dan indikator fokus sangat jelas.",
    visualTraits: [
      "Pastikan rasio kontras teks dan tombol melampaui WCAG AAA bila memungkinkan serta border 2px terlihat jelas.",
      "Setiap input, kartu, dan tombol wajib memiliki batas tepi kontras tinggi agar mudah dikenali.",
      "Gunakan ring fokus 3px yang jelas pada elemen interaktif saat menerima fokus keyboard.",
    ],
    cssRecipe:
      ".hc-surface { border: 2px solid var(--vk-color-text); background: var(--vk-color-surface); color: var(--vk-color-text); }",
    buttonRecipe:
      "Tombol kontras tinggi berborder 2px tebal; hover menginversi atau menebalkan underline/ring, active menampakkan klik tegas.",
    antiPatterns: [
      "Dilarang memakai teks abu-abu pudar, transparansi lemah, atau tombol tanpa batas jelas.",
    ],
    modifiers: {
      highContrast: true,
      btnRadius: "var(--vk-radius-sm)",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "0 2px 0 var(--vk-color-text)",
      btnShadowHover: "0 4px 0 var(--vk-color-text)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(2px)",
      cardBorder: "2px solid var(--vk-color-text)",
      cardShadow: "none",
    },
  },
  {
    number: 26,
    slug: "aurora-mesh-gradient",
    name: "Aurora / Mesh Gradient UI",
    category: "Translucent & Fluid",
    summary:
      "Latar mesh/aurora lembut multi-titik berpadu kartu bersih agar nuansa atmosferik berkelas tanpa mengorbankan keterbacaan.",
    visualTraits: [
      "Berikan latar aurora radial-gradient berlapis halus di hero atau kanvas utama memakai warna primary + accent fondasi.",
      "Jaga kartu konten tetap solid/semi-solid bersih agar teks tetap punya kontras >= 4.5:1.",
      "Gunakan sudut membulat lembut dan sorotan badge bercahaya halus.",
    ],
    cssRecipe:
      ".aurora-hero { background: radial-gradient(circle at 15% 20%, color-mix(in srgb, var(--vk-color-primary) 24%, transparent), transparent 46%), radial-gradient(circle at 85% 25%, color-mix(in srgb, var(--vk-color-accent) 22%, transparent), transparent 46%), var(--vk-color-surface); }",
    buttonRecipe:
      "Tombol kapsul halus dengan glow lembut senada aurora; hover mengangkat tombol + menyala lembut, active scale(0.97).",
    antiPatterns: [
      "Jangan menaruh teks kecil langsung di atas area gradasi ramai tanpa backing permukaan.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 18, lg: 26 },
      btnRadius: "999px",
      btnBorder:
        "1px solid color-mix(in srgb, var(--vk-color-primary) 35%, rgba(255, 255, 255, 0.35))",
      btnShadow: "0 6px 20px color-mix(in srgb, var(--vk-color-primary) 26%, transparent)",
      btnShadowHover: "0 10px 28px color-mix(in srgb, var(--vk-color-accent) 34%, transparent)",
      btnHoverTransform: "translateY(-2px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 12px 32px rgba(15, 23, 42, 0.1)",
      surfaceTintCss:
        "background-image: radial-gradient(circle at 12% 10%, color-mix(in srgb, var(--vk-color-primary) 22%, transparent), transparent 46%), radial-gradient(circle at 88% 12%, color-mix(in srgb, var(--vk-color-accent) 20%, transparent), transparent 44%), radial-gradient(circle at 50% 90%, color-mix(in srgb, var(--vk-color-primary) 12%, transparent), transparent 48%);",
    },
  },
  {
    number: 27,
    slug: "organic-hand-drawn",
    name: "Organic / Hand-Drawn UI",
    category: "Craft & Organic",
    summary:
      "Gaya personal hangat dengan sudut melengkung organik asimetris, garis sketsa 2px ramah, dan aksen ilustrasi garis tangan.",
    visualTraits: [
      "Gunakan variasi radius organik pada kartu/kontainer serta garis SVG bergelombang atau sketsa tipis sebagai aksen.",
      "Kartu memakai border 1.5-2px yang terasa seperti sketsa pulpen di kertas hangat.",
      "Tombol dan tag dibuat ramah seperti catatan tempel atau label tulisan tangan.",
    ],
    cssRecipe:
      ".organic-card { border: 2px solid var(--vk-color-text); border-radius: 18px 24px 20px 26px; background: var(--vk-color-surface); box-shadow: 3px 4px 0 var(--vk-color-border); }",
    buttonRecipe:
      "Tombol organik membulat asimetris tipis dengan border 2px; hover berayun/naik ringan, active menekan membulat.",
    antiPatterns: [
      "Hindari garis lurus klinis kaku dan sudut 0px ala terminal.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 20, lg: 28 },
      btnRadius: "16px 20px 18px 22px",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "2px 3px 0 var(--vk-color-text)",
      btnShadowHover: "4px 5px 0 var(--vk-color-text)",
      btnHoverTransform: "translate(-1px, -2px)",
      btnActiveTransform: "translate(2px, 2px)",
      cardBorder: "2px solid var(--vk-color-text)",
      cardShadow: "3px 4px 0 var(--vk-color-border)",
    },
  },
  {
    number: 28,
    slug: "corporate-memphis",
    name: "Corporate Memphis",
    category: "Craft & Organic",
    summary:
      "Blok ilustrasi vektor datar penuh warna ceria, bentuk organik abstrak, dan kartu ramah yang komunikatif.",
    visualTraits: [
      "Sertakan elemen ilustrasi SVG vektor datar bergaya karakter/geometri ceria memakai warna primary + accent fondasi.",
      "Kartu dan banner memakai radius nyaman (16-24px) dengan blok warna pastel/bersih tanpa bayangan gelap berat.",
      "Tipografi judul bersahabat, bulat/tebal, berpadu dengan CTA menonjol.",
    ],
    cssRecipe:
      ".memphis-banner { background: var(--vk-color-surface-alt); border-radius: 22px; border: 1px solid var(--vk-color-border); padding: var(--vk-space-6); }",
    buttonRecipe:
      "Tombol pil solid besar berkarakter ramah; hover mengembang ringan dan menaikkan saturasi, active scale(0.96).",
    antiPatterns: [
      "Jangan merender halaman gelap murung atau garis brutalistik penuh tepi keras.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 18, lg: 26 },
      btnRadius: "999px",
      btnBorder: "2px solid transparent",
      btnShadow: "0 4px 12px rgba(15, 23, 42, 0.1)",
      btnShadowHover: "0 8px 18px rgba(15, 23, 42, 0.16)",
      btnHoverTransform: "translateY(-2px) scale(1.02)",
      btnActiveTransform: "scale(0.96)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 6px 20px rgba(15, 23, 42, 0.06)",
    },
  },
  {
    number: 29,
    slug: "isometric-3d",
    name: "3D Isometric UI",
    category: "Tactile & Dimensional",
    summary:
      "Kartu, ikon, dan ilustrasi berperspektif 3D isometrik berlapis dengan ketebalan sisi bawah dan aksen volume nyata.",
    visualTraits: [
      "Berikan efek ketebalan bawah pada kartu/tombol (box-shadow bertingkat padat 0 5px 0) untuk kesan volume 3D.",
      "Tambahkan ilustrasi atau diagram mini isometrik SVG inline pada blok hero/ringkasan.",
      "Gunakan hierarki lapisan yang jelas antara elemen depan yang menonjol dan latar datar.",
    ],
    cssRecipe:
      ".iso-card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); border-bottom-width: 4px; border-radius: var(--vk-radius-md); box-shadow: 0 10px 24px rgba(15,23,42,0.12); }",
    buttonRecipe:
      "Tombol 3D bertingkat dengan sisi bawah tebal (0 4px 0); hover naik -1px, active tertekan penuh ke bawah (+3px).",
    antiPatterns: [
      "Hindari tombol pipih tanpa dimensi kedalaman sama sekali.",
    ],
    modifiers: {
      btnRadius: "10px",
      btnBorder: "1px solid rgba(15, 23, 42, 0.22)",
      btnShadow: "0 4px 0 rgba(15, 23, 42, 0.28), 0 6px 12px rgba(15, 23, 42, 0.12)",
      btnShadowHover: "0 5px 0 rgba(15, 23, 42, 0.3), 0 8px 16px rgba(15, 23, 42, 0.16)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(3px)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 6px 0 rgba(15, 23, 42, 0.08), 0 12px 24px rgba(15, 23, 42, 0.1)",
    },
  },
  {
    number: 30,
    slug: "collage-scrapbook",
    name: "Collage / Scrapbook UI",
    category: "Craft & Organic",
    summary:
      "Susunan tempelan kartu kertas, label selotip/stiker, sudut rotasi kecil ekspresif, dan lapisan bayangan kertas.",
    visualTraits: [
      "Beri rotasi miring halus (-1.5deg s.d. 1.5deg) pada kartu highlight/stiker catatan (bukan pada teks utama tabel).",
      "Gunakan badge berborder putus-putus atau gaya label kertas ditempel dengan shadow tipis tajam.",
      "Padukan warna surface kertas hangat dengan elemen visual kolase bertumpuk ringan.",
    ],
    cssRecipe:
      ".scrap-card { background: var(--vk-color-surface); border: 1.5px solid var(--vk-color-text); box-shadow: 4px 4px 0 rgba(15,23,42,0.16); transform: rotate(-0.8deg); }",
    buttonRecipe:
      "Tombol stiker kertas berborder tegas dengan shadow tempelan; hover meluruskan sudut & naik, active menekan rapat ke kertas.",
    antiPatterns: [
      "Jangan memiringkan seluruh formulir/tabel panjang hingga sulit dibaca.",
    ],
    modifiers: {
      radiusOverride: { sm: 4, md: 8, lg: 12 },
      btnRadius: "6px",
      btnBorder: "1.5px solid var(--vk-color-text)",
      btnShadow: "3px 3px 0 rgba(15, 23, 42, 0.22)",
      btnShadowHover: "5px 5px 0 rgba(15, 23, 42, 0.28)",
      btnHoverTransform: "translate(-1px, -2px) rotate(-0.5deg)",
      btnActiveTransform: "translate(2px, 2px)",
      cardBorder: "1.5px solid var(--vk-color-text)",
      cardShadow: "4px 4px 0 rgba(15, 23, 42, 0.15)",
    },
  },
  {
    number: 31,
    slug: "kinetic-typography",
    name: "Kinetic Typography UI",
    category: "Motion & Narrative",
    summary:
      "Tipografi display raksasa sebagai elemen hero utama, kontras skala huruf ekstrem, dan irama gerak huruf CSS.",
    visualTraits: [
      "Jadikan judul <h1> dan metrik angka sangat besar serta dominan memenuhi komposisi layar.",
      "Gunakan variasi bobot, huruf aksen disorot badge/underline, dan spasi baris rapat (line-height ~1.05) untuk display.",
      "Tambahkan animasi CSS halus yang menghormati prefers-reduced-motion pada sorotan teks atau CTA.",
    ],
    cssRecipe:
      ".kinetic-title { font-family: var(--vk-font-display); font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1.05; letter-spacing: -0.03em; }",
    buttonRecipe:
      "Tombol tipografi tegas (teks tracking dinamis + panah/indikator geser saat hover); active menekan presisi.",
    antiPatterns: [
      "Hindari judul kecil tenggelam di antara kotak-kotak kartu seragam.",
    ],
    modifiers: {
      btnRadius: "999px",
      btnBorder: "1.5px solid var(--vk-color-text)",
      btnShadow: "none",
      btnShadowHover: "0 6px 18px rgba(15, 23, 42, 0.16)",
      btnHoverTransform: "translateY(-1px) scale(1.03)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-1)",
    },
  },
  {
    number: 32,
    slug: "scrollytelling",
    name: "Scrollytelling",
    category: "Motion & Narrative",
    summary:
      "Alur bercerita berurutan dari atas ke bawah dengan bab bernomor jelas, ringkasan lengket, dan progres visual tiap tahapan.",
    visualTraits: [
      "Bagi halaman menjadi bab/tahap bernomor jelas (01, 02, 03) dengan garis alur penghubung vertikal.",
      "Sediakan header atau panel ringkasan naratif yang menuntun user dari masalah hingga aksi akhir.",
      "Setiap bab diakhiri kartu pratinjau/metrik atau tombol transisi menuju tahap berikutnya.",
    ],
    cssRecipe:
      ".story-step { border-left: 3px solid var(--vk-color-primary); padding-left: var(--vk-space-5); margin-bottom: var(--vk-space-6); }",
    buttonRecipe:
      "Tombol lanjutan naratif berbentuk pil elegan dengan indikator arah; hover menggeser lembut ke depan, active menekan.",
    antiPatterns: [
      "Jangan memecah alur menjadi grid dashboard terpotong-potong tanpa urutan cerita.",
    ],
    modifiers: {
      btnRadius: "999px",
      btnBorder: "1px solid transparent",
      btnShadow: "0 4px 12px rgba(15, 23, 42, 0.1)",
      btnShadowHover: "0 8px 20px rgba(15, 23, 42, 0.16)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "var(--vk-shadow-1)",
    },
  },
  {
    number: 33,
    slug: "gamified-ui",
    name: "Gamified UI",
    category: "Motion & Narrative",
    summary:
      "Antarmuka penuh motivasi dengan progress bar XP, streak/lencana pencapaian, kartu misi, dan tombol taktil memuaskan.",
    visualTraits: [
      "Tampilkan elemen progres (bar XP, level, streak, lencana pencapaian) secara kontekstual sesuai fitur PRD.",
      "Kartu misi/tugas dibuat mengundang interaksi dengan indikator status selesai dan hadiah poin/progres.",
      "Gunakan tombol tebal berdimensi bawah 3D sehingga setiap klik terasa memuaskan.",
    ],
    cssRecipe:
      ".quest-card { background: var(--vk-color-surface); border: 2px solid var(--vk-color-border); border-bottom-width: 5px; border-radius: 16px; }",
    buttonRecipe:
      "Tombol taktil bergaya gim dengan tepi bawah 4px solid; hover naik -1px, active tertekan penuh rata ke dasar.",
    antiPatterns: [
      "Hindari antarmuka kaku tanpa umpan balik progres atau pencapaian.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 16, lg: 22 },
      btnRadius: "14px",
      btnBorder: "2px solid rgba(15, 23, 42, 0.22)",
      btnShadow: "0 4px 0 rgba(15, 23, 42, 0.28)",
      btnShadowHover: "0 5px 0 rgba(15, 23, 42, 0.32)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "translateY(3px)",
      cardBorder: "2px solid var(--vk-color-border)",
      cardShadow: "0 5px 0 rgba(15, 23, 42, 0.08), 0 10px 20px rgba(15, 23, 42, 0.08)",
    },
  },
  {
    number: 34,
    slug: "generative-ai-adaptive",
    name: "Generative / AI-Adaptive UI",
    category: "Motion & Narrative",
    summary:
      "Antarmuka cerdas adaptif dengan prompt/command bar sentral, kartu rekomendasi kontekstual, chip aksi cepat, dan status berpikir AI.",
    visualTraits: [
      "Sediakan command/prompt composer kontekstual beserta chip saran 1-klik yang adaptif terhadap tugas halaman.",
      "Tampilkan kartu respons terstruktur (ringkasan + perbandingan opsi + tombol terapkan/simpan) dengan border aksen bercahaya lembut.",
      "Gunakan badge status cerdas dan aksen gradasi halus pada elemen sorotan AI.",
    ],
    cssRecipe:
      ".ai-card { background: var(--vk-color-surface); border: 1px solid var(--vk-color-accent); border-radius: 16px; box-shadow: 0 8px 28px color-mix(in srgb, var(--vk-color-accent) 18%, transparent); }",
    buttonRecipe:
      "Tombol aksi cerdas beradius membulat nyaman + glow aksen halus; hover menyalakan ring aksen, active memadat scale(0.97).",
    antiPatterns: [
      "Jangan hanya menyalin kotak chat kosong biasa; hadirkan kontrol adaptif dan saran terstruktur.",
    ],
    modifiers: {
      radiusOverride: { sm: 10, md: 16, lg: 22 },
      btnRadius: "12px",
      btnBorder:
        "1px solid color-mix(in srgb, var(--vk-color-accent) 42%, var(--vk-color-border))",
      btnShadow: "0 4px 14px color-mix(in srgb, var(--vk-color-accent) 22%, transparent)",
      btnShadowHover: "0 8px 24px color-mix(in srgb, var(--vk-color-primary) 32%, transparent)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 10px 28px rgba(15, 23, 42, 0.1)",
      surfaceTintCss:
        "background-image: radial-gradient(circle at 80% 10%, color-mix(in srgb, var(--vk-color-primary) 16%, transparent), transparent 42%), radial-gradient(circle at 18% 85%, color-mix(in srgb, var(--vk-color-accent) 14%, transparent), transparent 42%);",
    },
  },
  {
    number: 35,
    slug: "material-you",
    name: "Material You",
    category: "Layout & Systems",
    summary:
      "Ekspresi tonal dinamis yang menurunkan variasi permukaan, container, dan state layer langsung dari warna utama fondasi.",
    visualTraits: [
      "Turunkan kontainer tonal lembut memakai color-mix() dari var(--vk-color-primary) di atas permukaan fondasi.",
      "Gunakan tombol kapsul penuh, chip adaptif, dan FAB beradius besar yang ramah sentuhan.",
      "Terapkan state layer halus saat hover dan aktif tanpa menumpuk shadow berat.",
    ],
    cssRecipe:
      ".m3y-tonal { background: color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface)); border-radius: 20px; border: 1px solid var(--vk-color-border); }",
    buttonRecipe:
      "Tombol pil ekspresif dengan state layer tonal; hover mengangkat lembut -1px, active merapat scale(0.97).",
    antiPatterns: [
      "Jangan mengunci palet bawaan Google; seluruh warna tonal wajib diturunkan dari fondasi pilihan user.",
    ],
    modifiers: {
      radiusOverride: { sm: 12, md: 20, lg: 28 },
      btnRadius: "999px",
      btnBorder: "1px solid transparent",
      btnShadow: "0 2px 8px rgba(15, 23, 42, 0.1)",
      btnShadowHover: "0 6px 14px rgba(15, 23, 42, 0.16)",
      btnHoverTransform: "translateY(-1px)",
      btnActiveTransform: "scale(0.97)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "0 3px 10px rgba(15, 23, 42, 0.06)",
    },
  },
  {
    number: 36,
    slug: "terminal",
    name: "Terminal",
    category: "Retro & Futuristic",
    summary:
      "Antarmuka baris perintah fungsional gelap dengan tipografi monospace, baris prompt terstruktur, dan tabel log padat.",
    visualTraits: [
      "Gunakan mode gelap dengan tipografi monospace di seluruh label, input prompt, dan tabel log.",
      "Pisahkan panel memakai garis 1px tegas bersudut tajam (0-4px) tanpa efek blur.",
      "Sajikan perintah dan status sistem dalam format terstruktur tanpa jendela lampu lalu lintas tiruan.",
    ],
    cssRecipe:
      ".term-panel { background: var(--vk-color-surface); border: 1px solid var(--vk-color-border); border-radius: 2px; font-family: var(--vk-font-mono); }",
    buttonRecipe:
      "Tombol perintah monospace bersudut tajam 2px; hover menyorot border primer, active menekan 1px.",
    antiPatterns: [
      "Dilarang memasang titik lampu lalu lintas jendela palsu atau animasi mengetik tanpa henti.",
    ],
    modifiers: {
      forceMode: "dark",
      radiusOverride: { sm: 0, md: 2, lg: 4 },
      displayFontOverride: "'JetBrains Mono', ui-monospace, monospace",
      bodyFontOverride: "'JetBrains Mono', ui-monospace, monospace",
      btnRadius: "2px",
      btnBorder: "1px solid var(--vk-color-primary)",
      btnShadow: "none",
      btnShadowHover: "0 0 0 1px var(--vk-color-primary)",
      btnHoverTransform: "none",
      btnActiveTransform: "translateY(1px)",
      cardBorder: "1px solid var(--vk-color-border)",
      cardShadow: "none",
    },
  },
  {
    number: 37,
    slug: "manga",
    name: "Manga",
    category: "Expressive & Bold",
    summary:
      "Panel berbingkai tinta tebal kontras tinggi, gelembung tooltip ekspresif, dan aksen halftone grafis terukur.",
    visualTraits: [
      "Bingkai panel, kartu, dan tombol dengan garis tinta 2-3px warna var(--vk-color-text) dan sudut tajam.",
      "Gunakan bayangan offset keras tanpa blur serta gelembung dialog atau badge berbingkai tegas.",
      "Batasi pola titik halftone hanya pada satu panel aksen agar teks utama tetap tajam terbaca.",
    ],
    cssRecipe:
      ".manga-panel { background: var(--vk-color-surface); border: 3px solid var(--vk-color-text); border-radius: 2px; box-shadow: 4px 4px 0 var(--vk-color-text); }",
    buttonRecipe:
      "Tombol panel tinta tebal berborder 2px dan shadow keras; hover mengangkat (-2px, -2px), active menutup offset.",
    antiPatterns: [
      "Jangan meniru karakter atau IP komik tertentu dan hindari halftone di belakang paragraf kecil.",
    ],
    modifiers: {
      radiusOverride: { sm: 0, md: 2, lg: 4 },
      btnRadius: "2px",
      btnBorder: "2px solid var(--vk-color-text)",
      btnShadow: "3px 3px 0 var(--vk-color-text)",
      btnShadowHover: "5px 5px 0 var(--vk-color-text)",
      btnHoverTransform: "translate(-2px, -2px)",
      btnActiveTransform: "translate(3px, 3px)",
      cardBorder: "3px solid var(--vk-color-text)",
      cardShadow: "4px 4px 0 var(--vk-color-text)",
    },
  },
] as const;

const STYLE_MAP = new Map<string, DesignUiStyleDefinition>(
  DESIGN_UI_STYLES.map((style) => [style.slug, style]),
);

export function resolveDesignUiStyleBySlug(
  slug: string | null | undefined,
): DesignUiStyleDefinition {
  if (slug) {
    const found = STYLE_MAP.get(slug.trim());
    if (found) return found;
  }
  return DESIGN_UI_STYLES[0]!;
}
