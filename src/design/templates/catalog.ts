import type { DesignTemplatePackPayload } from "@/lib/schemas/design";

export interface BuiltInTemplatePackItem {
  id: string;
  source: "builtin";
  slug: string;
  name: string;
  description: string;
  category: DesignTemplatePackPayload["category"];
  highlights: readonly string[];
  payload: DesignTemplatePackPayload;
}

export const BUILTIN_TEMPLATE_PACKS: readonly BuiltInTemplatePackItem[] = [
  {
    id: "builtin-saas-bento-launch",
    source: "builtin",
    slug: "saas-bento-launch",
    name: "SaaS Bento & Interactive Showcase",
    description:
      "Landing page produk B2B dengan hero fokus tunggal, grid bento asimetris, carousel testimoni/alur, dan ringkasan metrik.",
    category: "saas",
    highlights: ["Bento Effects", "Carousel", "Charts", "Antislop Persuade"],
    payload: {
      schemaVersion: 1,
      slug: "saas-bento-launch",
      name: "SaaS Bento & Interactive Showcase",
      description:
        "Landing page produk B2B dengan hero fokus tunggal, grid bento asimetris, carousel alur kerja, dan grafik nilai.",
      category: "saas",
      uiStyle: "custom",
      colorMode: "light",
      effectLevel: "balanced",
      radiusPreset: "medium",
      sandboxMode: "standard",
      enabledPlugins: ["bento-effects", "carousel", "charts"],
      customPalette: {
        name: "Cobalt Slate SaaS",
        mode: "light",
        bg: "#F8FAFC",
        surface: "#FFFFFF",
        surfaceAlt: "#EFF6FF",
        text: "#0F172A",
        muted: "#475569",
        border: "#DCE5F2",
        primary: "#1D4ED8",
        accent: "#0EA5E9",
      },
      typography: {
        display: "Plus Jakarta Sans",
        body: "Inter",
        mono: "JetBrains Mono",
      },
      sharedCss: `.vk-shell-nav{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:16px 24px;border-bottom:1px solid var(--vk-color-border);background:var(--vk-color-surface);}
.vk-hero-panel{max-width:1120px;margin:0 auto;padding:48px 24px;}`,
      suggestedPages: [
        { key: "landing", title: "Beranda Produk", route: "/", surfaceMode: "persuade" },
        { key: "harga", title: "Paket Harga", route: "/pricing", surfaceMode: "persuade" },
        { key: "dasbor", title: "Konsol Ringkas", route: "/dashboard", surfaceMode: "operate" },
      ],
      userBrief:
        "Rancang halaman Mode Bebas bergaya SaaS modern dengan grid bento asimetris memakai [data-vk-spotlight] (bukan 3 kartu fitur identik), satu hero focal point jelas dengan CTA spesifik produk, carousel interaktif ([data-vk-carousel]) alur produk, serta kartu KPI nyata memakai [data-vk-chart]. Pertahankan kontras tinggi, nol angka fiktif, dan navigasi konsisten antar halaman.",
    },
  },
  {
    id: "builtin-editorial-scrollytelling",
    source: "builtin",
    slug: "editorial-scrollytelling",
    name: "Editorial Long-Form Scrollytelling",
    description:
      "Presentasi narasi bertahap dengan visual tetap di samping alur cerita, progress bar gulir, dan komposisi tipografi editorial.",
    category: "editorial",
    highlights: ["Scrollytelling", "Carousel", "68ch Readability"],
    payload: {
      schemaVersion: 1,
      slug: "editorial-scrollytelling",
      name: "Editorial Long-Form Scrollytelling",
      description:
        "Halaman cerita interaktif dengan sticky visual stage yang berganti saat paragraf naratif digulir.",
      category: "editorial",
      uiStyle: "custom",
      colorMode: "light",
      effectLevel: "balanced",
      radiusPreset: "sharp",
      sandboxMode: "standard",
      enabledPlugins: ["scrollytelling", "carousel"],
      customPalette: {
        name: "Warm Ink Paper",
        mode: "light",
        bg: "#FAF8F5",
        surface: "#FFFFFF",
        surfaceAlt: "#F2EFE9",
        text: "#18181B",
        muted: "#52525B",
        border: "#E4DFD5",
        primary: "#18181B",
        accent: "#B45309",
      },
      typography: {
        display: "Instrument Serif",
        body: "Plus Jakarta Sans",
        mono: "JetBrains Mono",
      },
      sharedCss: `.vk-editorial-measure{max-width:65ch;line-height:1.65;}`,
      suggestedPages: [
        { key: "cerita-utama", title: "Cerita Utama", route: "/", surfaceMode: "experience" },
        { key: "bab-detail", title: "Ulasan Mendalam", route: "/detail", surfaceMode: "read" },
      ],
      userBrief:
        "Bangun pengalaman scrollytelling editorial hangat menggunakan plugin Scrollytelling (sticky visual stage [data-vk-pin], progres gulir [data-vk-scrub], paralaks halus [data-vk-parallax], dan angka [data-vk-counter]) serta tipografi serif display berpasangan dengan body sans-serif terbaca <= 65ch. Sisipkan [data-vk-carousel] arsip gambar di penutup cerita.",
    },
  },
  {
    id: "builtin-creative-portfolio-spotlight",
    source: "builtin",
    slug: "creative-portfolio-spotlight",
    name: "Portofolio & Case Study Galeri",
    description:
      "Etalase karya desain/engineering dengan filter kategori interaktif, modal inspeksi studi kasus, dan bento sorotan.",
    category: "portfolio",
    highlights: ["Portfolio Gallery", "Bento Effects", "Carousel"],
    payload: {
      schemaVersion: 1,
      slug: "creative-portfolio-spotlight",
      name: "Portofolio & Case Study Galeri",
      description:
        "Portofolio profesional dengan filter kategori klien-side, preview karya penuh, dan transisi spotlight.",
      category: "portfolio",
      uiStyle: "custom",
      colorMode: "dark",
      effectLevel: "balanced",
      radiusPreset: "medium",
      sandboxMode: "standard",
      enabledPlugins: ["portfolio", "bento-effects", "carousel"],
      customPalette: {
        name: "Obsidian Gallery",
        mode: "dark",
        bg: "#0B0D12",
        surface: "#141821",
        surfaceAlt: "#1B2130",
        text: "#F3F5F8",
        muted: "#9AA5B4",
        border: "#273042",
        primary: "#38BDF8",
        accent: "#F59E0B",
      },
      typography: {
        display: "Space Grotesk",
        body: "Inter",
        mono: "JetBrains Mono",
      },
      sharedCss: `.vk-gallery-shell{max-width:1180px;margin:0 auto;padding:36px 24px;}`,
      suggestedPages: [
        { key: "beranda-karya", title: "Etalase Karya", route: "/", surfaceMode: "experience" },
        { key: "tentang-studio", title: "Profil & Layanan", route: "/about", surfaceMode: "persuade" },
      ],
      userBrief:
        "Rancang portofolio studio/individu bermode surface experience dengan panggung karya besar, filter kategori aktif via plugin Portfolio ([data-vk-filter-group], [data-vk-filter-trigger], [data-vk-filter-item]), lightbox modal ([data-vk-lightbox-trigger]), dan bento spotlight ([data-vk-spotlight]) untuk highlight pencapaian nyata tanpa klaim palsu.",
    },
  },
  {
    id: "builtin-analytics-command-desk",
    source: "builtin",
    slug: "analytics-command-desk",
    name: "Dashboard Analitik & Operasional",
    description:
      "Workspace operasional padat-terbaca untuk admin, SaaS, dan analitik bisnis dengan grafik SVG interaktif dan state tabel lengkap.",
    category: "dashboard",
    highlights: ["Charts SVG", "Operate Surface", "Tabel & Filter Nyata"],
    payload: {
      schemaVersion: 1,
      slug: "analytics-command-desk",
      name: "Dashboard Analitik & Operasional",
      description:
        "Dashboard admin presisi dengan grafik bar/line SVG ber-tooltip dan tabel keputusan cepat.",
      category: "dashboard",
      uiStyle: "custom",
      colorMode: "light",
      effectLevel: "calm",
      radiusPreset: "sharp",
      sandboxMode: "standard",
      enabledPlugins: ["charts"],
      customPalette: {
        name: "Nordic Console",
        mode: "light",
        bg: "#F4F6F9",
        surface: "#FFFFFF",
        surfaceAlt: "#EBF0F5",
        text: "#0F172A",
        muted: "#475569",
        border: "#D5DEE8",
        primary: "#0F766E",
        accent: "#2563EB",
      },
      typography: {
        display: "Plus Jakarta Sans",
        body: "Inter",
        mono: "JetBrains Mono",
      },
      sharedCss: `.vk-console-topbar{display:flex;align-items:center;justify-content:space-between;height:56px;padding:0 20px;background:var(--vk-color-surface);border-bottom:1px solid var(--vk-color-border);}`,
      suggestedPages: [
        { key: "ringkasan", title: "Ringkasan Analitik", route: "/", surfaceMode: "operate" },
        { key: "laporan", title: "Daftar Transaksi", route: "/transactions", surfaceMode: "operate" },
        { key: "pengaturan", title: "Pengaturan Workspace", route: "/settings", surfaceMode: "operate" },
      ],
      userBrief:
        "Buat dashboard operasional berorientasi surface mode operate (intensity calm): sidebar/topbar ringkas identik lintas halaman via shared_css, grafik pendapatan & retensi menggunakan plugin Charts SVG ([data-vk-chart]), serta tabel data tabular-nums dengan kontrol pencarian dan modal CRUD.",
    },
  },
  {
    id: "builtin-commerce-lookbook",
    source: "builtin",
    slug: "commerce-lookbook",
    name: "E-Commerce Lookbook & Carousel",
    description:
      "Katalog produk modern dengan slider produk unggulan, galeri filter koleksi, dan ringkasan detail varian cepat.",
    category: "ecommerce",
    highlights: ["Carousel Slider", "Portfolio Filter", "Responsive Storefront"],
    payload: {
      schemaVersion: 1,
      slug: "commerce-lookbook",
      name: "E-Commerce Lookbook & Carousel",
      description:
        "Etalase toko digital dengan slider koleksi musiman dan kartu produk berdimensi seragam.",
      category: "ecommerce",
      uiStyle: "custom",
      colorMode: "light",
      effectLevel: "balanced",
      radiusPreset: "medium",
      sandboxMode: "standard",
      enabledPlugins: ["carousel", "portfolio"],
      customPalette: {
        name: "Terracotta Atelier",
        mode: "light",
        bg: "#FCFBF9",
        surface: "#FFFFFF",
        surfaceAlt: "#F5F0EB",
        text: "#1F1D1A",
        muted: "#625D56",
        border: "#E5DDD5",
        primary: "#9A3412",
        accent: "#15803D",
      },
      typography: {
        display: "DM Sans",
        body: "Inter",
        mono: "JetBrains Mono",
      },
      suggestedPages: [
        { key: "etalase", title: "Lookbook Koleksi", route: "/", surfaceMode: "persuade" },
        { key: "katalog", title: "Katalog Produk", route: "/catalog", surfaceMode: "experience" },
        { key: "keranjang", title: "Ringkasan Pesanan", route: "/checkout", surfaceMode: "operate" },
      ],
      userBrief:
        "Bangun storefront produk terkurasi lengkap dengan carousel koleksi utama ([data-vk-carousel]), filter kategori produk & tab detail via plugin Portfolio ([data-vk-filter-group], [data-vk-filter-trigger], [data-vk-filter-item], [data-vk-tabs]), dan halaman checkout/keranjang yang jernih tanpa pop-up mengganggu.",
    },
  },
  {
    id: "builtin-3d-sandbox-showcase",
    source: "builtin",
    slug: "3d-sandbox-showcase",
    name: "Open Sandbox (React & Three.js)",
    description:
      "Paket siap pakai untuk proyek eksperimental yang membutuhkan komponen React interaktif atau adegan WebGL Three.js via Open Sandbox.",
    category: "creative",
    highlights: ["Open Sandbox", "React 19 + Three.js", "HTML Fallback"],
    payload: {
      schemaVersion: 1,
      slug: "3d-sandbox-showcase",
      name: "Open Sandbox (React & Three.js)",
      description:
        "Showcase imersif berbasis React / Three.js ESM dengan snapshot HTML fallback untuk grid multi-halaman.",
      category: "creative",
      uiStyle: "custom",
      colorMode: "dark",
      effectLevel: "expressive",
      radiusPreset: "round",
      sandboxMode: "open_sandbox",
      sandboxDependencies: {
        react: "19",
        "react-dom": "19",
        three: "0.170.0",
      },
      enabledPlugins: ["bento-effects", "scrollytelling"],
      customPalette: {
        name: "Deep Studio Dark",
        mode: "dark",
        bg: "#090B10",
        surface: "#121622",
        surfaceAlt: "#1A2033",
        text: "#F8FAFC",
        muted: "#94A3B8",
        border: "#29334D",
        primary: "#06B6D4",
        accent: "#F43F5E",
      },
      typography: {
        display: "Syne",
        body: "Inter",
        mono: "JetBrains Mono",
      },
      suggestedPages: [
        { key: "stage-3d", title: "Panggung Interaktif 3D", route: "/", surfaceMode: "experience" },
        { key: "dokumentasi", title: "Arsitektur Showcase", route: "/specs", surfaceMode: "read" },
      ],
      userBrief:
        "Aktifkan Mode Open Sandbox untuk membuat komponen interaktif React/Three.js pada parameter sandbox_code (memakai import ESM 'react', 'three', dll.), sambil selalu menyertakan parameter html snapshot yang bersih agar pratinjau kanvas & ekspor statis tetap tajam.",
    },
  },
  {
    id: "builtin-luxury-3d-scrollytelling",
    source: "builtin",
    slug: "luxury-3d-scrollytelling",
    name: "Luxury 3D Scrollytelling",
    description:
      "Etalase editorial mewah dengan panggung produk 3D Three.js, koreografi scroll GSAP + Lenis, palet hangat, dan tipografi serif klasik.",
    category: "editorial",
    highlights: ["Three.js + Addons", "GSAP ScrollTrigger + Lenis", "GLB & Procedural 3D"],
    payload: {
      schemaVersion: 1,
      slug: "luxury-3d-scrollytelling",
      name: "Luxury 3D Scrollytelling",
      description:
        "Pengalaman cerita produk mewah dengan objek 3D PBR interaktif yang mengikuti alur gulir pengguna, dilengkapi snapshot HTML fallback.",
      category: "editorial",
      uiStyle: "custom",
      colorMode: "light",
      effectLevel: "expressive",
      radiusPreset: "sharp",
      sandboxMode: "open_sandbox",
      sandboxDependencies: {
        react: "19.0.0",
        "react-dom": "19.0.0",
        "lucide-react": "0.469.0",
        three: "0.170.0",
        gsap: "3.15.1",
        lenis: "1.3.27",
      },
      enabledPlugins: ["scrollytelling", "carousel"],
      customPalette: {
        name: "Atelier Parchment & Amber",
        mode: "light",
        bg: "#F5EFE6",
        surface: "#EFE6D8",
        surfaceAlt: "#E7DAC6",
        text: "#2A120E",
        muted: "#65473E",
        border: "#D8C8B4",
        primary: "#5C1E16",
        accent: "#8A5518",
      },
      typography: {
        display: "Cormorant Garamond",
        body: "Inter",
        mono: "JetBrains Mono",
      },
      sharedCss: `.vk-atelier-nav{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 28px;border-bottom:1px solid var(--vk-color-border);background:var(--vk-color-bg);}
.vk-editorial-measure{max-width:65ch;line-height:1.65;}`,
      suggestedPages: [
        { key: "home", title: "Rumah Produk 3D", route: "/", surfaceMode: "experience" },
        { key: "collection", title: "Koleksi & Varian", route: "/collection", surfaceMode: "persuade" },
        { key: "atelier", title: "Kisah Atelier", route: "/atelier", surfaceMode: "read" },
      ],
      userBrief:
        "Baca panduan vibekit://designkit/craft-guides/webgl-3d sebelum menulis halaman. Gunakan Mode Open Sandbox Dual-Output: simpan html snapshot editorial lengkap (memakai [data-vk-pin], [data-vk-scrub], dan [data-vk-carousel] untuk galeri varian) sekaligus sandbox_code TSX interaktif berbasis Three.js (LatheGeometry / MeshPhysicalMaterial / RoomEnvironment atau GLTFLoader vk-asset://<slug>.glb) yang dikendalikan GSAP ScrollTrigger + Lenis. Hormati prefers-reduced-motion, batasi pixel ratio <= 2, dan bersihkan seluruh resource WebGL via dispose().",
    },
  },
];

export function listBuiltInTemplatePacks(): readonly BuiltInTemplatePackItem[] {
  return BUILTIN_TEMPLATE_PACKS;
}

export function findBuiltInTemplatePackBySlug(
  slug: string,
): BuiltInTemplatePackItem | null {
  return BUILTIN_TEMPLATE_PACKS.find((item) => item.slug === slug) ?? null;
}
