export interface DesignTokens {
  mode: "light" | "dark";
  color: {
    bg: string;
    surface: string;
    surfaceAlt: string;
    text: string;
    muted: string;
    border: string;
    primary: string;
    primaryContrast: string;
    accent: string;
    success: string;
    warning: string;
    danger: string;
  };
  font: {
    display: string;
    body: string;
    mono: string;
  };
  radius: {
    sm: number;
    md: number;
    lg: number;
  };
  space: [number, number, number, number, number, number, number, number];
  shadow: {
    s1: string;
    s2: string;
  };
  text: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    "2xl": number;
    "3xl": number;
  };
}

export interface DesignFoundationSeed {
  slug: string;
  name: string;
  description: string;
  platform: "both" | "web" | "mobile";
  tokens: DesignTokens;
  rulesMd: string;
  sortOrder: number;
  active: boolean;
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

const LIGHT_SEMANTIC = {
  success: "#15803D",
  warning: "#B45309",
  danger: "#B91C1C",
};

const DARK_SEMANTIC = {
  success: "#22C55E",
  warning: "#F59E0B",
  danger: "#F87171",
};

const LIGHT_SHADOWS = {
  s1: "0 1px 2px rgba(15, 23, 42, 0.06)",
  s2: "0 8px 24px rgba(15, 23, 42, 0.08)",
};

const DARK_SHADOWS = {
  s1: "0 1px 2px rgba(0, 0, 0, 0.35)",
  s2: "0 10px 28px rgba(0, 0, 0, 0.45)",
};

export const DEFAULT_DESIGN_FOUNDATIONS: DesignFoundationSeed[] = [
  {
    slug: "netral-bersih",
    name: "Netral Bersih",
    description:
      "Tampilan terang yang rapi dan serbaguna untuk aplikasi bisnis, kasir, maupun produktivitas harian.",
    platform: "both",
    sortOrder: 1,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FFFFFF",
        surface: "#F7F7F8",
        surfaceAlt: "#EFEFF2",
        text: "#111827",
        muted: "#6B7280",
        border: "#E5E7EB",
        primary: "#2563EB",
        primaryContrast: "#FFFFFF",
        accent: "#0EA5E9",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Pertahankan ruang kosong yang lega agar informasi mudah dipindai.",
      "- Gunakan maksimal satu tombol aksi utama berwarna primary per layar.",
      "- Hindari gradien dekoratif; andalkan garis border halus untuk memisahkan kartu.",
      "- Gunakan huruf kapital hanya untuk label status atau badge kecil.",
    ].join("\n"),
  },
  {
    slug: "hangat-kedai",
    name: "Hangat Kedai",
    description:
      "Nuansa krem hangat dengan tipografi serif ramah, cocok untuk kuliner, kafe, UMKM, dan katalog produk.",
    platform: "both",
    sortOrder: 2,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FBF6EF",
        surface: "#FFFFFF",
        surfaceAlt: "#F4ECE1",
        text: "#2B1D14",
        muted: "#7A6556",
        border: "#E8DCCB",
        primary: "#8B4A2B",
        primaryContrast: "#FFFFFF",
        accent: "#D9A441",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'DM Serif Display', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 10, md: 14, lg: 20 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan font display serif hanya untuk judul halaman dan heading utama.",
      "- Jaga kartu tetap terang (#FFFFFF) di atas latar krem agar kontras teks kuat.",
      "- Pakai warna accent keemasan secukupnya untuk sorotan promo atau badge favorit.",
      "- Hindari bayangan gelap yang terlalu tajam; gunakan sudut membulat lembut.",
    ].join("\n"),
  },
  {
    slug: "gelap-teknologi",
    name: "Gelap Teknologi",
    description:
      "Mode gelap kontras tinggi dengan aksen teal modern untuk dashboard analitik, developer tool, dan SaaS.",
    platform: "both",
    sortOrder: 3,
    active: true,
    tokens: {
      mode: "dark",
      color: {
        bg: "#0B1020",
        surface: "#131A2E",
        surfaceAlt: "#1A233D",
        text: "#E6EAF5",
        muted: "#8B95B3",
        border: "#232C47",
        primary: "#22D3A6",
        primaryContrast: "#04130F",
        accent: "#818CF8",
        ...DARK_SEMANTIC,
      },
      font: {
        display: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "'JetBrains Mono', ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: DARK_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan permukaan surface dan garis border tipis untuk membedakan elevasi kartu.",
      "- Pakai font mono untuk ID, angka metrik, kode, dan timestamp.",
      "- Pastikan teks di atas tombol primary teal selalu gelap (#04130F) agar kontras tinggi.",
      "- Hindari neon glow berlebihan yang menurunkan keterbacaan tabel.",
    ].join("\n"),
  },
  {
    slug: "segar-hijau",
    name: "Segar Hijau",
    description:
      "Palet hijau alami yang tenang dan modern untuk kesehatan, pendidikan, keuangan syariah, atau agribisnis.",
    platform: "both",
    sortOrder: 4,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F6FBF7",
        surface: "#FFFFFF",
        surfaceAlt: "#EBF5EE",
        text: "#10261A",
        muted: "#52705D",
        border: "#D7E9DC",
        primary: "#15803D",
        primaryContrast: "#FFFFFF",
        accent: "#F59E0B",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Plus Jakarta Sans', system-ui, sans-serif",
        body: "'Plus Jakarta Sans', system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 12, md: 16, lg: 24 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan sudut membulat lembut (radius md/lg) untuk nuansa ramah dan mudah didekati.",
      "- Sorot progres atau status positif dengan hijau primary secara konsisten.",
      "- Batasi warna accent kuning hanya untuk pengingat atau indikator sorotan penting.",
      "- Kelompokkan informasi terkait ke dalam kartu putih bersih dengan jarak minimal 16px.",
    ].join("\n"),
  },
  {
    slug: "editorial-tegas",
    name: "Editorial Tegas",
    description:
      "Gaya majalah digital dengan sudut tajam dan kontras tipografi kuat untuk media, portofolio, dan publikasi.",
    platform: "both",
    sortOrder: 5,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FAFAF7",
        surface: "#FFFFFF",
        surfaceAlt: "#F1F0EA",
        text: "#161616",
        muted: "#5E5E5E",
        border: "#DEDED8",
        primary: "#C2410C",
        primaryContrast: "#FFFFFF",
        accent: "#1D4ED8",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Playfair Display', Georgia, serif",
        body: "'Source Sans 3', system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 2, md: 4, lg: 8 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Pertahankan sudut tajam (2-8px) dan garis pemisah horizontal yang tegas.",
      "- Bangun hierarki bacaan yang jelas antara judul serif besar dan paragraf sans-serif.",
      "- Gunakan warna terakota primary hanya untuk CTA utama dan penanda kategori aktif.",
      "- Hindari dekorasi kartu bertumpuk; biarkan tipografi menjadi pusat perhatian.",
    ].join("\n"),
  },
  {
    slug: "biru-laut",
    name: "Biru Laut",
    description:
      "Palet biru profesional yang menenangkan untuk layanan publik, logistik, travel, dan aplikasi mobile modern.",
    platform: "both",
    sortOrder: 6,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F3F8FC",
        surface: "#FFFFFF",
        surfaceAlt: "#E7F1F9",
        text: "#0C2233",
        muted: "#4F6B80",
        border: "#D3E3EF",
        primary: "#0369A1",
        primaryContrast: "#FFFFFF",
        accent: "#14B8A6",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "Manrope, system-ui, sans-serif",
        body: "Manrope, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 14, md: 18, lg: 28 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan bentuk pil atau sudut membulat besar untuk tombol dan filter utama.",
      "- Pisahkan navigasi utama dengan jelas dan sisakan ruang lega untuk konten inti.",
      "- Pakai biru laut primary untuk aksi utama dan teal accent untuk indikator sekunder.",
      "- Jaga keterbacaan angka dan label dengan bobot font medium hingga semibold.",
    ].join("\n"),
  },
];

