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
  category: "brand" | "classic";
  fontDisplayName: string;
  swatches: readonly string[];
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
  // === 19 Brand Foundations ===
  {
    slug: "ramp",
    name: "Ramp",
    description:
      "Palet finansial cerah beraksen kuning lime tegas dan tipografi Inter yang tajam untuk dashboard operasional cepat.",
    category: "brand",
    fontDisplayName: "Inter",
    swatches: ["#E2F426", "#F7FBC9", "#C9DF0E", "#A6BA00"],
    platform: "both",
    sortOrder: 1,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FAFBF7",
        surface: "#FFFFFF",
        surfaceAlt: "#F4F6EC",
        text: "#111827",
        muted: "#57606A",
        border: "#E3E6D8",
        primary: "#D9EC1E",
        primaryContrast: "#111827",
        accent: "#A6BA00",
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
      "- Pertahankan kontras gelap #111827 di atas sorotan kuning lime primary agar angka dan CTA tajam terbaca.",
      "- Susun ringkasan finansial/tabel dengan ruang putih rapi dan pemisah border netral tipis.",
      "- Pakai font mono untuk kode transaksi, metrik angka, dan persentase.",
    ].join("\n"),
  },
  {
    slug: "cal-com",
    name: "Cal.com",
    description:
      "Monokrom modern presisi berkarakter produk SaaS penjadwalan dengan tipografi geometris tebal.",
    category: "brand",
    fontDisplayName: "Cal Sans UI",
    swatches: ["#18181B", "#71717A", "#3F3F46", "#09090B"],
    platform: "both",
    sortOrder: 2,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F8F8FA",
        surface: "#FFFFFF",
        surfaceAlt: "#F1F1F4",
        text: "#18181B",
        muted: "#52525B",
        border: "#E4E4E7",
        primary: "#18181B",
        primaryContrast: "#FFFFFF",
        accent: "#52525B",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Cal Sans', 'Plus Jakarta Sans', Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Pertahankan palet abu-abu karbon presisi dengan tombol primer hitam tegas.",
      "- Gunakan heading geometris padat dengan tracking sedikit rapat untuk judul layar.",
      "- Pisahkan kartu pengaturan dan jadwal menggunakan border tipis rapi.",
    ].join("\n"),
  },
  {
    slug: "raycast",
    name: "Raycast",
    description:
      "Mode gelap performa tinggi dengan aksen merah koral dan biru kobalt untuk command center dan tool produktivitas.",
    category: "brand",
    fontDisplayName: "Inter",
    swatches: ["#0B0B0F", "#FF6363", "#4F2D7F", "#1E3A8A"],
    platform: "both",
    sortOrder: 3,
    active: true,
    tokens: {
      mode: "dark",
      color: {
        bg: "#0B0B0F",
        surface: "#14141B",
        surfaceAlt: "#1C1C26",
        text: "#F4F4F7",
        muted: "#9CA3B8",
        border: "#272736",
        primary: "#FF6363",
        primaryContrast: "#0B0B0F",
        accent: "#4E349E",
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
      "- Gunakan latar gelap pekat (#0B0B0F) dengan panel bertingkat (#14141B) dan border tipis.",
      "- Pakai merah koral primary secara terfokus pada tombol aksi utama dan badge shortcut.",
      "- Sajikan shortcut keyboard dan perintah cepat dengan font mono rapi.",
    ].join("\n"),
  },
  {
    slug: "railway",
    name: "Railway",
    description:
      "Kanvas gelap elegan memadukan serif IBM Plex yang berwibawa dengan violet elektrik dan magenta infrastruktur.",
    category: "brand",
    fontDisplayName: "IBM Plex Serif",
    swatches: ["#0E0D14", "#3E2F5B", "#6D28D9", "#C026D3"],
    platform: "both",
    sortOrder: 4,
    active: true,
    tokens: {
      mode: "dark",
      color: {
        bg: "#0E0D14",
        surface: "#171522",
        surfaceAlt: "#201D30",
        text: "#F3F2F8",
        muted: "#A39EB8",
        border: "#2B2640",
        primary: "#6D28D9",
        primaryContrast: "#FFFFFF",
        accent: "#C026D3",
        ...DARK_SEMANTIC,
      },
      font: {
        display: "'IBM Plex Serif', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "'JetBrains Mono', ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: DARK_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan font display IBM Plex Serif untuk judul hero dan kepala bagian utama.",
      "- Jaga panel infrastruktur tetap gelap plum (#171522) beraksen violet dan magenta secukupnya.",
      "- Tampilkan status layanan dan log memakai label mono berindikator warna semantik.",
    ].join("\n"),
  },
  {
    slug: "intercom",
    name: "Intercom",
    description:
      "Kombinasi krem hangat, biru royal pekat, dan taupe netral yang ramah namun terpercaya untuk aplikasi layanan pelanggan.",
    category: "brand",
    fontDisplayName: "Inter",
    swatches: ["#F5F2EA", "#0038D4", "#111111", "#CFC8BA"],
    platform: "both",
    sortOrder: 5,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F8F6F0",
        surface: "#FFFFFF",
        surfaceAlt: "#EEEAE0",
        text: "#111111",
        muted: "#5A564E",
        border: "#DDD7C9",
        primary: "#0038D4",
        primaryContrast: "#FFFFFF",
        accent: "#B8AF9E",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 10, md: 14, lg: 20 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Padukan kartu putih bersih di atas latar krem lembut agar percakapan dan alur terasa bersahabat.",
      "- Arahkan fokus utama ke tombol aksi biru royal (#0038D4) yang kontras.",
      "- Gunakan permukaan krem taupe (#EEEAE0) untuk panel ringkasan sekunder.",
    ].join("\n"),
  },
  {
    slug: "attio",
    name: "Attio",
    description:
      "Palet putih sejuk, biru kobalt jernih, dan abu slate modern untuk CRM data-centric serta workspace tim.",
    category: "brand",
    fontDisplayName: "Inter",
    swatches: ["#F9FAFB", "#1D63ED", "#14161B", "#CBD5E1"],
    platform: "both",
    sortOrder: 6,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FAFAFC",
        surface: "#FFFFFF",
        surfaceAlt: "#F1F4F9",
        text: "#14161B",
        muted: "#5B6475",
        border: "#E2E8F0",
        primary: "#1D63ED",
        primaryContrast: "#FFFFFF",
        accent: "#64748B",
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
      "- Susun tabel, filter, dan properti relasi dengan kepadatan rapi serta garis sejuk #E2E8F0.",
      "- Pakai biru #1D63ED untuk tautan aktif, filter terpilih, dan aksi primer.",
      "- Jaga ikon dan lencana tetap ringkas sehingga informasi inti mendominasi layar.",
    ].join("\n"),
  },
  {
    slug: "miro",
    name: "Miro",
    description:
      "Latar putih terang dengan kuning matahari, biru elektrik, dan mint kolaboratif bersama font Inter Tight dinamis.",
    category: "brand",
    fontDisplayName: "Inter Tight",
    swatches: ["#FFFFFF", "#FFD02F", "#2F54EB", "#47D7C2"],
    platform: "both",
    sortOrder: 7,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FFFFFF",
        surface: "#F8FAFC",
        surfaceAlt: "#F1F5F9",
        text: "#0F172A",
        muted: "#475569",
        border: "#E2E8F0",
        primary: "#2F54EB",
        primaryContrast: "#FFFFFF",
        accent: "#FFD02F",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Inter Tight', Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 18 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan aksen kuning #FFD02F dan cyan mint seperlunya untuk sorotan kolaborasi atau catatan.",
      "- Pertahankan tombol aksi primer biru #2F54EB yang tegas dan jelas.",
      "- Pakai tracking ringkas Inter Tight pada judul board dan penanda kategori.",
    ].join("\n"),
  },
  {
    slug: "figma",
    name: "Figma",
    description:
      "Palet kreatif penuh energi memadukan oranye koral, ungu terang, dan biru langit di atas kanvas bersih.",
    category: "brand",
    fontDisplayName: "Inter",
    swatches: ["#F24E1E", "#7C3AED", "#0D99FF"],
    platform: "both",
    sortOrder: 8,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FFFFFF",
        surface: "#F7F7F8",
        surfaceAlt: "#EFEFF2",
        text: "#18181B",
        muted: "#52525B",
        border: "#E4E4E7",
        primary: "#6D28D9",
        primaryContrast: "#FFFFFF",
        accent: "#F24E1E",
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
      "- Padukan permukaan netral bersih dengan warna ungu/oranye aksen untuk menandai elemen kreatif.",
      "- Gunakan kontrol tool bar ringkas dan panel properti terstruktur rapi.",
      "- Pertahankan kontras tinggi pada label tombol primer ungu.",
    ].join("\n"),
  },
  {
    slug: "lattice",
    name: "Lattice",
    description:
      "Nuansa HR modern optimis dengan hijau lime cerah, mint lembut, dan merah muda pastel di atas permukaan jernih.",
    category: "brand",
    fontDisplayName: "Cal Sans UI",
    swatches: ["#C3F462", "#D1FAE5", "#FBCFE8"],
    platform: "both",
    sortOrder: 9,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FAFCF8",
        surface: "#FFFFFF",
        surfaceAlt: "#F1F8EC",
        text: "#132015",
        muted: "#4B5E4F",
        border: "#DCEBD4",
        primary: "#B8F25A",
        primaryContrast: "#132015",
        accent: "#F472B6",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Cal Sans', 'Plus Jakarta Sans', Inter, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 10, md: 14, lg: 20 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan teks gelap #132015 di atas tombol lime #B8F25A agar mudah terbaca.",
      "- Pakai sentuhan pastel mint dan pink secara hemat pada kartu ringkasan dan avatar status.",
      "- Bangun tata letak ramah untuk alur SDM, umpan balik tim, dan target kinerja.",
    ].join("\n"),
  },
  {
    slug: "harvest",
    name: "Harvest",
    description:
      "Latar krem hangat, oranye cerah bertenaga, persik lembut, dan tipografi IBM Plex Serif untuk pelacakan waktu dan proyek.",
    category: "brand",
    fontDisplayName: "IBM Plex Serif",
    swatches: ["#FDF7F0", "#FA5D00", "#FF9A76", "#1C1917"],
    platform: "both",
    sortOrder: 10,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FDF7F0",
        surface: "#FFFFFF",
        surfaceAlt: "#F7EBDD",
        text: "#1C1917",
        muted: "#6B5E54",
        border: "#EADBC9",
        primary: "#FA5D00",
        primaryContrast: "#111827",
        accent: "#C2410C",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'IBM Plex Serif', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan latar krem #FDF7F0 dan kartu putih bersih untuk daftar waktu/proyek yang nyaman.",
      "- Terapkan oranye cerah #FA5D00 pada CTA utama dengan teks gelap kontras tinggi.",
      "- Gunakan IBM Plex Serif untuk judul utama agar terasa humanis.",
    ].join("\n"),
  },
  {
    slug: "seline",
    name: "Seline",
    description:
      "Minimalisme bersih berbasis biru langit, biru es pucat, hitam tajam, dan Inter Tight untuk analitik ringan.",
    category: "brand",
    fontDisplayName: "Inter Tight",
    swatches: ["#2EA3F2", "#E6F4FE", "#090D16"],
    platform: "both",
    sortOrder: 11,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FFFFFF",
        surface: "#F5FAFF",
        surfaceAlt: "#E6F4FE",
        text: "#090D16",
        muted: "#4E5D73",
        border: "#D4E8FA",
        primary: "#0369A1",
        primaryContrast: "#FFFFFF",
        accent: "#38BDF8",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Inter Tight', Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Tonjolkan angka statistik dengan Inter Tight bold di atas permukaan biru es yang tenang.",
      "- Jaga komponen navigasi tetap ringkas agar grafik dan kartu metrik mendominasi layar.",
      "- Pakai biru #0369A1 pada tombol dan indikator aktif.",
    ].join("\n"),
  },
  {
    slug: "dimension",
    name: "Dimension",
    description:
      "Nuansa malam navy pekat beraksen biru periwinkle dan pasir hangat dengan Geist Sans yang modern presisi.",
    category: "brand",
    fontDisplayName: "Geist Sans",
    swatches: ["#050914", "#9BBDF9", "#3B669E", "#B89378"],
    platform: "both",
    sortOrder: 12,
    active: true,
    tokens: {
      mode: "dark",
      color: {
        bg: "#050914",
        surface: "#0D1528",
        surfaceAlt: "#14203B",
        text: "#E8EFFD",
        muted: "#95A5C6",
        border: "#1F2E50",
        primary: "#9BBDF9",
        primaryContrast: "#050914",
        accent: "#B89378",
        ...DARK_SEMANTIC,
      },
      font: {
        display: "'Geist', Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "'JetBrains Mono', ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: DARK_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Pertahankan latar navy malam dengan garis pemisah biru tua #1F2E50.",
      "- Gunakan biru lembut #9BBDF9 berteks gelap untuk CTA utama dan aksen pasir hangat sebagai sorotan sekunder.",
      "- Sajikan status build/deployment dengan rapi dalam kartu berstruktur jelas.",
    ].join("\n"),
  },
  {
    slug: "mintlify",
    name: "Mintlify",
    description:
      "Dokumentasi & pengetahuan bersih memakai Libre Baskerville serif yang rapi dipadu hijau zamrud dan mint segar.",
    category: "brand",
    fontDisplayName: "Libre Baskerville",
    swatches: ["#F9FCF9", "#0D7A4E", "#16E294", "#84F429"],
    platform: "both",
    sortOrder: 13,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F8FCF9",
        surface: "#FFFFFF",
        surfaceAlt: "#EAF7EF",
        text: "#0C2118",
        muted: "#486658",
        border: "#D1EAD9",
        primary: "#0D7A4E",
        primaryContrast: "#FFFFFF",
        accent: "#16E294",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Libre Baskerville', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "'JetBrains Mono', ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Padukan judul editorial Libre Baskerville dengan paragraf isi sans-serif yang jernih.",
      "- Gunakan hijau zamrud #0D7A4E untuk menu aktif dan tombol aksi primer.",
      "- Beri blok kode/referensi latar mint sangat lembut (#EAF7EF).",
    ].join("\n"),
  },
  {
    slug: "voiceflow",
    name: "Voiceflow",
    description:
      "Kanvas builder modern memadukan Libre Baskerville klasik dengan biru kobalt cerah dan oranye terang penuh energi.",
    category: "brand",
    fontDisplayName: "Libre Baskerville",
    swatches: ["#F2F6F8", "#2E6DF6", "#F9521E", "#151920"],
    platform: "both",
    sortOrder: 14,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F7FAFB",
        surface: "#FFFFFF",
        surfaceAlt: "#EDF2F6",
        text: "#121821",
        muted: "#536073",
        border: "#DCE4EC",
        primary: "#2563EB",
        primaryContrast: "#FFFFFF",
        accent: "#F9521E",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Libre Baskerville', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan latar biru abu sangat muda sebagai alas untuk kartu langkah kerja putih.",
      "- Pakai biru primer #2563EB untuk aksi utama dan oranye #F9521E untuk sorotan aktif.",
      "- Tampilkan alur percabangan/konfigurasi secara visual ringkas.",
    ].join("\n"),
  },
  {
    slug: "user-interviews",
    name: "User Interviews",
    description:
      "Teal pinus berkarakter tenang dan koral hangat dengan font editorial Newsreader untuk riset serta survei pengguna.",
    category: "brand",
    fontDisplayName: "Newsreader",
    swatches: ["#1E6F6D", "#0E3C3C", "#EE6F57"],
    platform: "both",
    sortOrder: 15,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F4F8F7",
        surface: "#FFFFFF",
        surfaceAlt: "#E5F0EE",
        text: "#0E2D2D",
        muted: "#466564",
        border: "#CBE0DC",
        primary: "#1E6F6D",
        primaryContrast: "#FFFFFF",
        accent: "#EE6F57",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "Newsreader, Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 18 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan font Newsreader pada judul pertanyaan/halaman untuk nuansa humanis dan tepercaya.",
      "- Jaga dominasi teal gelap (#1E6F6D) pada kontrol utama dan koral (#EE6F57) untuk sorotan penting.",
      "- Buat formulir dan kartu peserta terasa ringan dan jelas terbaca.",
    ].join("\n"),
  },
  {
    slug: "programa",
    name: "Programa",
    description:
      "Estetika studio desain & arsitektur dengan kontras Bodoni Moda tinggi, kuning pastel, mint lembut, dan hitam arang.",
    category: "brand",
    fontDisplayName: "Bodoni Moda",
    swatches: ["#F8F7F0", "#FBF89A", "#232522", "#CCF7DA"],
    platform: "both",
    sortOrder: 16,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FAFAF5",
        surface: "#FFFFFF",
        surfaceAlt: "#F2F1E8",
        text: "#1E1F1D",
        muted: "#5C5D58",
        border: "#E1E0D5",
        primary: "#1E1F1D",
        primaryContrast: "#FFFFFF",
        accent: "#FBF89A",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Bodoni Moda', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 6, md: 10, lg: 14 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Tonjolkan kontras ketebalan tipografi Bodoni Moda pada judul halaman dan kartu galeri/katalog.",
      "- Gunakan warna netral gading dengan aksen kuning lembut dan mint untuk label kategori.",
      "- Pertahankan komposisi bersih ala studio interior/desain.",
    ].join("\n"),
  },
  {
    slug: "caldera",
    name: "Caldera",
    description:
      "Tipografi condensed Barlow tegas berpadu abu sejuk, oranye terang, dan indigo untuk protokol serta performa tinggi.",
    category: "brand",
    fontDisplayName: "Barlow Condensed",
    swatches: ["#E4E4E7", "#FA4811", "#4F46E5", "#09090B"],
    platform: "both",
    sortOrder: 17,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F4F4F5",
        surface: "#FFFFFF",
        surfaceAlt: "#E8E8EC",
        text: "#111111",
        muted: "#52525B",
        border: "#D4D4D8",
        primary: "#4338CA",
        primaryContrast: "#FFFFFF",
        accent: "#FA4811",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Barlow Condensed', Inter, system-ui, sans-serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 6, md: 10, lg: 14 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan Barlow Condensed berbobot tegas untuk judul metrik, angka hero, dan kepala modul.",
      "- Padukan indigo primary dengan oranye vermilion secara kontras pada tombol/status kritis.",
      "- Pertahankan struktur kartu yang kokoh dan tegas.",
    ].join("\n"),
  },
  {
    slug: "calendly",
    name: "Calendly",
    description:
      "Biru tepercaya, langit muda, dan navy pekat dengan tipografi Manrope jernih untuk alur reservasi dan koordinasi.",
    category: "brand",
    fontDisplayName: "Manrope",
    swatches: ["#FAF8F2", "#60B5F7", "#0A1D37", "#2A5BD7"],
    platform: "both",
    sortOrder: 18,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#FAFAF7",
        surface: "#FFFFFF",
        surfaceAlt: "#EEF5FC",
        text: "#0B1F3A",
        muted: "#4F6480",
        border: "#D6E3F0",
        primary: "#2563EB",
        primaryContrast: "#FFFFFF",
        accent: "#60A5FA",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "Manrope, system-ui, sans-serif",
        body: "Manrope, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 10, md: 14, lg: 20 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Sajikan kalender, slot waktu, atau langkah konfirmasi dengan teks navy jelas di atas putih bersih.",
      "- Sorot slot terpilih dan aksi utama menggunakan biru #2563EB.",
      "- Beri ruang klik lega pada kartu pilihan dan tombol langkah berikutnya.",
    ].join("\n"),
  },
  {
    slug: "ditto",
    name: "Ditto",
    description:
      "Hangat editorial zaitun gading dengan aksen kuning emas, indigo malam, dan Hedvig Letters Serif yang berkarakter.",
    category: "brand",
    fontDisplayName: "Hedvig Letters Serif",
    swatches: ["#ECECE0", "#F5D016", "#100E2E", "#FAF8F0"],
    platform: "both",
    sortOrder: 19,
    active: true,
    tokens: {
      mode: "light",
      color: {
        bg: "#F8F7F0",
        surface: "#FFFFFF",
        surfaceAlt: "#ECECE0",
        text: "#100E2E",
        muted: "#575570",
        border: "#DFDDD0",
        primary: "#100E2E",
        primaryContrast: "#FFFFFF",
        accent: "#F5D016",
        ...LIGHT_SEMANTIC,
      },
      font: {
        display: "'Hedvig Letters Serif', Georgia, serif",
        body: "Inter, system-ui, sans-serif",
        mono: "JetBrains Mono, ui-monospace, monospace",
      },
      radius: { sm: 8, md: 12, lg: 16 },
      space: DEFAULT_SPACE,
      shadow: LIGHT_SHADOWS,
      text: DEFAULT_TEXT,
    },
    rulesMd: [
      "- Gunakan Hedvig Letters Serif pada judul dan kutipan penting agar terasa berkarakter penerbitan.",
      "- Pakai indigo malam pekat #100E2E untuk tombol primer dan aksen kuning #F5D016 untuk lencana sorotan.",
      "- Pertahankan latar zaitun gading lembut agar bacaan panjang terasa nyaman.",
    ].join("\n"),
  },

  // === 6 Fondasi Klasik (Kompatibilitas Proyek Lama) ===
  {
    slug: "netral-bersih",
    name: "Netral Bersih",
    description:
      "Tampilan terang yang rapi dan serbaguna untuk aplikasi bisnis, kasir, maupun produktivitas harian.",
    category: "classic",
    fontDisplayName: "Inter",
    swatches: ["#FFFFFF", "#F7F7F8", "#2563EB", "#0EA5E9"],
    platform: "both",
    sortOrder: 20,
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
    category: "classic",
    fontDisplayName: "DM Serif Display",
    swatches: ["#FBF6EF", "#FFFFFF", "#8B4A2B", "#D9A441"],
    platform: "both",
    sortOrder: 21,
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
    category: "classic",
    fontDisplayName: "Inter",
    swatches: ["#0B1020", "#131A2E", "#22D3A6", "#818CF8"],
    platform: "both",
    sortOrder: 22,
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
    category: "classic",
    fontDisplayName: "Plus Jakarta Sans",
    swatches: ["#F6FBF7", "#FFFFFF", "#15803D", "#F59E0B"],
    platform: "both",
    sortOrder: 23,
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
    category: "classic",
    fontDisplayName: "Playfair Display",
    swatches: ["#FAFAF7", "#161616", "#C2410C", "#1D4ED8"],
    platform: "both",
    sortOrder: 24,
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
    category: "classic",
    fontDisplayName: "Manrope",
    swatches: ["#F3F8FC", "#FFFFFF", "#0369A1", "#14B8A6"],
    platform: "both",
    sortOrder: 25,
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
