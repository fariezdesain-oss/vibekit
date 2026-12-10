export const SHOWCASE_SECTION_IDS = [
  "foundation",
  "interface",
  "layout",
  "icons",
  "diagram",
  "motion",
] as const;

export type ShowcaseSectionId = (typeof SHOWCASE_SECTION_IDS)[number];

export interface ShowcaseSectionMeta {
  id: ShowcaseSectionId;
  label: string;
  description: string;
}

export const SHOWCASE_SECTIONS: readonly ShowcaseSectionMeta[] = [
  {
    id: "foundation",
    label: "A. Foundation",
    description: "Token warna, tipografi, spasi, radius, dan elevasi bawaan kit.",
  },
  {
    id: "interface",
    label: "B. Interface",
    description: "Tombol, form, kontrol pilihan, tabel, navigasi, tab, akordeon, dan dialog.",
  },
  {
    id: "layout",
    label: "C. Card & Layout",
    description: "Kartu, bento grid, split hero, dan susunan tata letak kit.",
  },
  {
    id: "icons",
    label: "D. Icon & Patterns",
    description: "32 ikon SVG resmi kit beserta pilihan pola latar bawaan.",
  },
  {
    id: "diagram",
    label: "E. Diagram",
    description: "Timeline, hierarki, grafik batang, donat, dan garis.",
  },
  {
    id: "motion",
    label: "F. Motion & Effects",
    description: "Animasi, efek hover, efek teks, permukaan, dan scroll reveal.",
  },
] as const;

export const BANNED_EM_DASH = "\u2014";
export const BANNED_EMOJI_RE = /\p{Extended_Pictographic}/u;

export const BANNED_CTAS = [
  "Mulai Sekarang",
  "Pelajari Lebih Lanjut",
  "Pelajari Selengkapnya",
  "Coba Gratis",
  "Daftar Gratis",
  "Get Started",
  "Learn More",
  "Sign Up Free",
  "Try For Free",
] as const;

export const BANNED_BUZZWORDS = [
  "revolusioner",
  "canggih",
  "mulus",
  "seamless",
  "stunning",
  "terdepan",
  "next-gen",
  "game-changing",
  "all-in-one",
  "unlock",
  "elevate",
  "empower",
  "delve",
  "cutting-edge",
  "revolutionary",
  "effortless",
  "ultimate",
  "terbaik di kelasnya",
] as const;

export const BANNED_TRUST_CLAIMS_RE =
  /(?:\b(?:\d[\d.,]*[KkMm]\+|\d{1,3}(?:[.,]\d{3})+\+)\s*(?:pengguna|pelanggan|tim|perusahaan|klien|unduhan|users|customers|teams)\b|\b99[.,]9%\s*(?:uptime|tersedia)?|\bdipercaya oleh\b|\btrusted by\b|(?:^|[\s(])#1\s+(?:platform|app|choice|rated|aplikasi|pilihan|terbaik)\b)/i;

export const BANNED_COMPLIANCE_CLAIMS_RE =
  /\b(?:SOC\s*2|ISO\s*27001|HIPAA|GDPR\s+compliant)\b/i;

export const BANNED_MARKETING_METRIC_CLAIMS_RE =
  /(?:\b\d[\d.,]*\s*\+?\s*(?:pengguna|pelanggan|tim|perusahaan|klien|unduhan|bintang|rating|users|customers|teams)\b|\b4[.,]\d\s*\/\s*5\b)/i;

export const BANNED_FILLER_DATA_RE =
  /(?:\b(?:john\s+doe|jane\s+doe|sarah\s+chen|acme\s+corp)\b|johndoe@example\.com|jane@example\.com|foo@bar\.com|let['\u2019]s\s+build\s+something)/i;
