import type { DesignPlatform } from "@/lib/schemas/design";

export function getHtmlContract(platform: DesignPlatform, language?: string): string {
  const isEn = language === "en";
  if (isEn) {
    return [
      "1. Send a <body> fragment (may include one or more <style> blocks). No <html>/<head> needed.",
      "2. FORBIDDEN: <script>, on* attributes, javascript:, <iframe>/<object>/<embed>/<base>/<meta>, <form action>, @import, external url(), <link>, external <img src>.",
      "3. Icons/images: inline SVG or data: URI; replace photos with styled placeholder blocks using design tokens.",
      "4. Colors/sizes: ONLY use var(--vk-*) CSS variables. Spacing in multiples of 4px. Radius from --vk-radius-*.",
      "5. Semantics & accessibility: exactly one <h1>, ordered headings, <nav>, <main>, <button>, alt on images, <label>/aria-label on inputs, contrast >= 4.5:1.",
      '6. States: mark empty/loading/error/success blocks with data-state="empty|loading|error|success".',
      '7. Inter-page links: <a href="#" data-link="page_key">.',
      "8. Realistic copy matching the PRD, never lorem ipsum.",
      platform === "mobile"
        ? '9. Mobile platform: wrap screen in <div class="vk-screen"> with padding-top: var(--vk-safe-top) and padding-bottom: var(--vk-safe-bottom); bottom nav <= 5 items (<nav class="vk-bottom-nav">); touch targets >= 44px; single column; no hover dependency.'
        : "9. Web platform: responsive layout (360px to 1440px), max content width ~1200px, top or side navigation, :hover/:focus-visible allowed.",
    ].join("\n");
  }

  return [
    "1. Kirim fragmen <body> (boleh disertai satu atau beberapa blok <style>). Tidak perlu <html>/<head>.",
    "2. DILARANG: <script>, atribut on*, javascript:, <iframe>/<object>/<embed>/<base>/<meta>, <form action>, @import, url() eksternal, <link>, <img src> eksternal.",
    "3. Gambar & ikon: SVG inline atau data: URI; foto diganti blok placeholder bergaya memakai token desain.",
    "4. Warna/ukuran: HANYA gunakan variabel var(--vk-*). Jarak kelipatan 4px. Radius dari --vk-radius-*.",
    "5. Semantik & aksesibilitas: tepat satu <h1>, heading berurutan, <nav>, <main>, <button>, alt pada gambar, <label>/aria-label pada input, kontras >= 4.5:1.",
    '6. State: tandai blok kosong/memuat/galat/sukses dengan data-state="empty|loading|error|success".',
    '7. Tautan antarhalaman: <a href="#" data-link="page_key">.',
    "8. Konten Bahasa Indonesia nyata sesuai PRD dan data contoh realistis (mis. Rp 24.500), tanpa lorem ipsum.",
    platform === "mobile"
      ? '9. Platform Mobile: bungkus layar dalam <div class="vk-screen"> dengan padding atas var(--vk-safe-top) dan bawah var(--vk-safe-bottom); navigasi bawah maks. 5 item (<nav class="vk-bottom-nav">); area sentuh >= 44px; satu kolom; tanpa mengandalkan hover.'
      : "9. Platform Web: tata letak responsif (360px sampai 1440px), lebar konten maks. ~1200px, navigasi atas/samping, boleh memakai :hover/:focus-visible.",
  ].join("\n");
}

export function getPlatformRules(platform: DesignPlatform): string[] {
  if (platform === "mobile") {
    return [
      "Frame: 390x844 (toggle 360x800) + status bar tiruan & safe area.",
      "Navigasi: tab bawah <= 5 item, header ringkas, tombol kembali.",
      "Interaksi: sentuh (>= 44px), tanpa mengandalkan hover.",
      "Tata letak: satu kolom, aksi utama di jangkauan jempol.",
      "Ukuran teks minimum: 14px isi, 12px label.",
    ];
  }
  return [
    "Frame: Desktop 1440x900, Tablet 768x1024, Ponsel 390x844 (HTML responsif sama).",
    "Navigasi: atas/samping, breadcrumb bila perlu.",
    "Interaksi: hover & fokus keyboard (:focus-visible).",
    "Tata letak: grid 12 kolom / flex responsif.",
    "Ukuran teks minimum: 14px isi, 12px label.",
  ];
}

export function getPlanDesignNextSteps(language?: string): string[] {
  if (language === "en") {
    return [
      "Read the PRD (user_flow, core_features) and feature structure. Define pages/screens for the main user flows.",
      "One page = one clear purpose. Every Phase 1 feature MUST be covered by at least one page.",
      "Web: 3-12 pages (4-10 typical). Mobile: 3-10 screens (4-8 typical, <= 5 main tabs).",
      "Call save_design_plan. DO NOT draft pages before the user approves the plan.",
    ];
  }
  return [
    "Baca PRD (user_flow, core_features) dan struktur fitur. Tentukan halaman/layar yang membentuk alur utama pengguna.",
    "Satu halaman = satu tujuan jelas. Semua fitur Fase 1 WAJIB tercakup minimal satu halaman.",
    "Web: 3-12 halaman (umumnya 4-10). Mobile: 3-10 layar (umumnya 4-8, maks. 5 tab utama).",
    "Panggil save_design_plan. Jangan membuat halaman sebelum user menyetujui rencana.",
  ];
}

export function getDraftWorkNextSteps(language?: string): string[] {
  if (language === "en") {
    return [
      "Build HTML for this page following context.html_contract and DESIGN.md.",
      "Render all planned sections in order using realistic copy and ONLY var(--vk-*) tokens.",
      'Mark each planned state with data-state="empty|loading|error|success".',
      "Call save_design_page, fix any lint warnings if needed (max 2 rounds), then call get_next_design_work.",
    ];
  }
  return [
    "Buat HTML untuk halaman ini mengikuti KONTRAK HTML di get_design_context dan DESIGN.md.",
    "Wujudkan semua sections sesuai urutan rencana dengan teks realistis dan HANYA variabel var(--vk-*).",
    'Tandai tiap state yang direncanakan dengan data-state="empty|loading|error|success".',
    "Panggil save_design_page, perbaiki peringatan lint bila perlu (maks. 2 putaran), lalu panggil get_next_design_work.",
  ];
}

export function getReviseWorkNextSteps(language?: string): string[] {
  if (language === "en") {
    return [
      "Read every open user comment (element vk_id + text). Change ONLY what was requested; preserve other parts.",
      "Save the updated HTML via save_design_page.",
      "Call resolve_design_comment for each addressed comment with a concise note of what changed.",
      "Then call get_next_design_work for the next pending item.",
    ];
  }
  return [
    "Baca seluruh komentar terbuka dari user (elemen vk_id + teks). Ubah HANYA yang diminta; pertahankan bagian lain.",
    "Simpan versi baru lewat save_design_page.",
    "Panggil resolve_design_comment untuk setiap komentar yang sudah dikerjakan beserta catatan singkat perubahannya.",
    "Setelah itu panggil get_next_design_work.",
  ];
}

