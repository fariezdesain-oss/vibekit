import type { DesignPlatform } from "@/lib/schemas/design";

export function getHtmlContract(
  platform: DesignPlatform,
  language?: string,
): string {
  const isEn = language === "en";
  if (isEn) {
    return [
      "1. Send a <body> fragment (may include one or more <style> blocks). No <html>/<head> needed.",
      "2. FORBIDDEN: <script>, on* attributes, javascript:, <iframe>/<object>/<embed>/<base>/<meta>, <form action>, @import, external url(), <link>, external <img src>.",
      "3. Icons/images: inline SVG or data: URI; replace photos with styled placeholder blocks using design tokens.",
      "4. Colors/sizes: ONLY use var(--vk-*) CSS variables (and rgba/gradient helpers required by the selected UI style). Spacing in multiples of 4px. Radius from --vk-radius-* / --vk-btn-radius.",
      "5. STYLE + FOUNDATION FUSION: strictly combine Foundation colors & typography (--vk-color-*, --vk-font-*) with ui_style.kit classes (.vk-btn, .vk-card, .vk-field, .vk-tabs, .vk-table, .vk-chart) and ui_style rules. Build with kit classes; do NOT rewrite base button/card/form CSS (custom CSS is for layout only). Use icons ONLY from ui_style.kit.icon_library.",
      "6. INTERACTIVE BUTTONS MANDATORY: every action control MUST be a semantic <button type=\"button|submit\" class=\"vk-btn ...\">, <input type=\"submit|button\" class=\"vk-btn ...\">, or <a href=\"#\" data-link=\"page_key\"> (never passive <div>/<span> fake buttons).",
      "7. Semantics & accessibility: exactly one <h1>, ordered headings, <nav>, <main>, alt on images, <label>/aria-label on inputs, contrast >= 4.5:1.",
      '8. States: mark empty/loading/error/success blocks with data-state="empty|loading|error|success".',
      '9. Inter-page links: <a href="#" data-link="page_key"> or <button data-link="page_key">.',
      "10. Realistic copy derived from PRD context; mark example values with data-sample. FORBIDDEN: lorem ipsum, invented testimonials/avatars/client logos, or fabricated stats/compliance claims (e.g. 10K+ users, 99.9% uptime, SOC 2).",
      platform === "mobile"
        ? '11. Mobile platform: wrap screen in <div class="vk-screen"> with padding-top: var(--vk-safe-top) and padding-bottom: var(--vk-safe-bottom); bottom nav <= 5 items (<nav class="vk-bottom-nav">); touch targets >= 44px; single column; no hover-only dependency.'
        : "11. Web platform: responsive layout (360px to 1440px), max content width ~1200px, top or side navigation, :hover/:focus-visible interactive polish.",
      "12. EFFECT BUDGET & MOTION STACK: respect ui_style.kit.effect_budget and ui_style.kit.motion_stack (GSAP + ScrollTrigger word reveals, Motion card entrance/hover, Lenis smooth scroll calibrated to ui_style). In HTML previews (no <script>), mark reveal headings with data-vk-reveal=\"words\" and use .vk-card/.vk-stat. Animate ONLY transform, opacity, color, background-color, border-color, box-shadow; never animate width, height, or letter-spacing; guard hover transforms with @media (hover: hover) and (pointer: fine); always respect prefers-reduced-motion.",
      "13. CRUD MODALS & FORMS: use .vk-modal + .vk-form-grid for create/edit forms with <= 5 fields (longer forms use a full page); every modal needs aria-labelledby + visible close control; delete confirmations use .vk-confirm naming the object, consequence, specific danger button, and Cancel.",
    ].join("\n");
  }

  return [
    "1. Kirim fragmen <body> (boleh disertai satu atau beberapa blok <style>). Tidak perlu <html>/<head>.",
    "2. DILARANG: <script>, atribut on*, javascript:, <iframe>/<object>/<embed>/<base>/<meta>, <form action>, @import, url() eksternal, <link>, <img src> eksternal.",
    "3. Gambar & ikon: SVG inline atau data: URI; foto diganti blok placeholder bergaya memakai token desain.",
    "4. Warna/ukuran: gunakan variabel var(--vk-*) untuk warna & font fondasi (rgba/gradient diperbolehkan seperlunya mengikuti resep gaya UI). Jarak kelipatan 4px. Radius dari --vk-radius-* / --vk-btn-radius.",
    "5. PADUAN FONDASI + STYLE KIT: wajib memadukan warna & font Foundation (--vk-color-*, --vk-font-*) dengan kelas ui_style.kit (.vk-btn, .vk-card, .vk-field, .vk-tabs, .vk-table, .vk-chart) dan aturan ui_style. Bangun dengan kelas kit; jangan tulis ulang CSS tombol/kartu/form (CSS kustom hanya untuk tata letak). Ikon hanya dari ui_style.kit.icon_library.",
    "6. WAJIB TOMBOL INTERAKTIF: setiap tombol aksi WAJIB memakai <button type=\"button|submit\" class=\"vk-btn ...\">, <input type=\"submit|button\" class=\"vk-btn ...\">, atau <a href=\"#\" data-link=\"page_key\"> (DILARANG membuat tombol palsu dari <div>/<span> pasif).",
    "7. Semantik & aksesibilitas: tepat satu <h1>, heading berurutan, <nav>, <main>, alt pada gambar, <label>/aria-label pada input, kontras >= 4.5:1.",
    '8. State: tandai blok kosong/memuat/galat/sukses dengan data-state="empty|loading|error|success".',
    '9. Tautan & navigasi antarhalaman: <a href="#" data-link="page_key"> atau <button type="button" data-link="page_key">.',
    "10. Konten Bahasa Indonesia nyata dari konteks PRD; tandai nilai contoh dengan atribut data-sample. DILARANG: lorem ipsum, testimoni/avatar/logo klien karangan, serta statistik atau klaim kepatuhan palsu (mis. 10K+ pengguna, 99,9% uptime, SOC 2).",
    platform === "mobile"
      ? '11. Platform Mobile: bungkus layar dalam <div class="vk-screen"> dengan padding atas var(--vk-safe-top) dan bawah var(--vk-safe-bottom); navigasi bawah maks. 5 item (<nav class="vk-bottom-nav">); area sentuh >= 44px; satu kolom; tetap interaktif saat disentuh.'
      : "11. Platform Web: tata letak responsif (360px sampai 1440px), lebar konten maks. ~1200px, navigasi atas/samping, lengkapi efek :hover/:active/:focus-visible pada tombol & tautan.",
    "12. ANGGARAN EFEK & MOTION STACK: patuhi ui_style.kit.effect_budget dan ui_style.kit.motion_stack (GSAP + ScrollTrigger judul per kata, Motion masuk & hover kartu, Lenis smooth scroll yang dikalibrasi ke ui_style). Pada pratinjau HTML (tanpa <script>), tandai judul dengan data-vk-reveal=\"words\" dan pakai .vk-card/.vk-stat. Animasikan HANYA transform, opacity, color, background-color, border-color, box-shadow; dilarang menganimasikan width/height/letter-spacing; bungkus hover transform dalam @media (hover: hover) and (pointer: fine); selalu hormati prefers-reduced-motion.",
    "13. MODAL & FORM CRUD: gunakan .vk-modal + .vk-form-grid untuk form <= 5 field (form kompleks tetap halaman penuh); setiap modal wajib punya judul aria-labelledby dan tombol tutup; konfirmasi hapus memakai .vk-confirm yang menyebut objek, konsekuensi, tombol bahaya spesifik, dan tombol Batal.",
  ].join("\n");
}

export function getPlatformRules(platform: DesignPlatform): string[] {
  if (platform === "mobile") {
    return [
      "Frame: 390x844 (toggle 360x800) + status bar tiruan & safe area.",
      "Navigasi: tab bawah <= 5 item, header ringkas, tombol kembali interaktif (data-link).",
      "Interaksi: target sentuh (>= 44px), seluruh tombol memakai feedback tekan aktif (:active) & fokus.",
      "Tata letak: satu kolom, aksi utama di jangkauan jempol.",
      "Ukuran teks minimum: 14px isi, 12px label.",
    ];
  }
  return [
    "Frame: Desktop 1440x900, Tablet 768x1024, Ponsel 390x844 (HTML responsif sama).",
    "Navigasi: atas/samping, breadcrumb bila perlu, tautan terhubung data-link.",
    "Interaksi: seluruh tombol wajib punya state :hover, :active, :focus-visible, :disabled.",
    "Tata letak: grid 12 kolom / flex responsif sesuai gaya UI terpilih.",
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

export function getDesignContextNextSteps(params: {
  status: "planning" | "plan_ready" | "building" | "done";
  projectId: string;
  designUrl: string;
  language?: string;
}): string[] {
  const isEn = params.language === "en";
  switch (params.status) {
    case "planning":
      return getPlanDesignNextSteps(params.language);
    case "plan_ready":
      return isEn
        ? [
            `Ask the user to review and approve the page plan at ${params.designUrl} ("Setujui rencana").`,
            "DO NOT draft any page until the user approves the plan.",
          ]
        : [
            `Minta user meninjau dan menyetujui rencana halaman di ${params.designUrl} ("Setujui rencana").`,
            "JANGAN membuat halaman sebelum user menyetujui rencana.",
          ];
    case "building":
      return isEn
        ? [
            `Call get_next_design_work with project_id "${params.projectId}" to claim the next pending revision or planned page.`,
            "Ensure every page blends the Foundation palette/typography with ui_style visual_traits & interactive button states.",
          ]
        : [
            `Panggil get_next_design_work dengan project_id "${params.projectId}" untuk mengambil tugas revisi atau draft halaman berikutnya.`,
            "Pastikan setiap halaman memadukan palet/font Foundation + ciri gaya ui_style + tombol interaktif (:hover/:active/:focus-visible).",
          ];
    case "done":
      return isEn
        ? [
            "Design is complete. Read page HTML and DESIGN.md for implementation via VibeKit MCP (get_task_design).",
            `If further design edits are needed, ask the user to add comments or click "Lanjutkan revisi" at ${params.designUrl}.`,
          ]
        : [
            "Desain sudah selesai. Gunakan HTML dan DESIGN.md ini untuk implementasi kode lewat MCP vibekit (get_task_design).",
            `Jika masih butuh perubahan desain, minta user menulis komentar di canvas atau menekan "Lanjutkan revisi" di ${params.designUrl}.`,
          ];
  }
}

export function getDraftWorkNextSteps(language?: string): string[] {
  if (language === "en") {
    return [
      "Build HTML for this page following context.html_contract, DESIGN.md, and work.design_brief (Foundation + UI Style + interactive buttons).",
      "Render all planned sections in order using realistic copy, ONLY var(--vk-*) tokens (plus style recipe gradients/shadows), and semantic interactive buttons with :hover/:active/:focus-visible states and data-link navigation.",
      'Mark each planned state with data-state="empty|loading|error|success".',
      "Call save_design_page, fix any lint warnings (including L18 interactive buttons) if needed (max 2 rounds), then call get_next_design_work.",
    ];
  }
  return [
    "Buat HTML untuk halaman ini mengikuti KONTRAK HTML, DESIGN.md, dan work.design_brief (padukan Foundation + UI Style + tombol interaktif).",
    "Wujudkan semua sections sesuai urutan rencana dengan teks realistis, variabel var(--vk-*), serta tombol semantik interaktif (<button> / <a data-link=...>) lengkap dengan state :hover, :active, dan :focus-visible.",
    'Tandai tiap state yang direncanakan dengan data-state="empty|loading|error|success".',
    "Panggil save_design_page, perbaiki peringatan lint (termasuk L18 tombol interaktif) bila perlu (maks. 2 putaran), lalu panggil get_next_design_work.",
  ];
}

export function getReviseWorkNextSteps(language?: string): string[] {
  if (language === "en") {
    return [
      'Read every open user comment (element vk_id + text). If element.vk_id is "frame", apply the revision to the whole screen rather than looking for data-vk-id="frame" in HTML. Preserve work.design_brief (Foundation + UI Style + interactive buttons) while changing ONLY what was requested.',
      "Save the updated HTML via save_design_page.",
      "Call resolve_design_comment for each addressed comment with a concise note of what changed.",
      "Then call get_next_design_work for the next pending item.",
    ];
  }
  return [
    'Baca seluruh komentar terbuka dari user (elemen vk_id + teks). Jika element.vk_id bernilai "frame", terapkan revisi pada keseluruhan layar (bukan mencari atribut data-vk-id="frame" di HTML). Pertahankan paduan work.design_brief (Foundation + UI Style + tombol interaktif) dan ubah HANYA yang diminta.',
    "Simpan versi baru lewat save_design_page.",
    "Panggil resolve_design_comment untuk setiap komentar yang sudah dikerjakan beserta catatan singkat perubahannya.",
    "Setelah itu panggil get_next_design_work.",
  ];
}
