import type { DesignPlatform } from "@/lib/schemas/design";

export function getHtmlContract(
  platform: DesignPlatform,
  language?: string,
  options?: { isCustomStyle?: boolean },
): string {
  const isEn = language === "en";
  const isCustomStyle = Boolean(options?.isCustomStyle);
  if (isEn) {
    return [
      "1. Send a <body> fragment (may include one or more <style> blocks). No <html>/<head> needed.",
      "2. FORBIDDEN: <script>, on* attributes, javascript:, <iframe>/<object>/<embed>/<base>/<meta>, <form action>, @import, external url(), <link>, external <img src>.",
      isCustomStyle
        ? "3. Icons/images (Custom Mode): use clean Lucide-style inline SVG icons (viewBox=\"0 0 24 24\", stroke=\"currentColor\", stroke-width=\"2\", stroke-linecap=\"round\", stroke-linejoin=\"round\") or data: URI; safe vector chart elements (<ellipse>, <radialGradient>, <clipPath>, <mask>, <text>, <tspan>) are supported; replace photos with styled placeholder blocks using design tokens (no external URLs)."
        : "3. Icons/images: inline SVG or data: URI; safe vector chart elements (<ellipse>, <radialGradient>, <clipPath>, <mask>, <text>, <tspan>) are supported; replace photos with styled placeholder blocks using design tokens.",
      isCustomStyle
        ? "4. Colors/sizes (Custom Mode): use var(--vk-*) CSS variables (populated from custom_palette/foundation and chosen typography) alongside any custom CSS, hex colors, gradients, borders, and typography needed to faithfully match the user's brief, template screenshot, and color palette image. Spacing in multiples of 4px; apply tabular-nums on metrics/prices."
        : "4. Colors/sizes: ONLY use var(--vk-*) CSS variables (and rgba/gradient helpers required by the selected UI style). Spacing in multiples of 4px. Radius from --vk-radius-* / --vk-btn-radius; apply tabular-nums on metrics/prices.",
      isCustomStyle
        ? "5. FIGMA-GRADE CUSTOM STYLE & MASTER COMPONENTS: faithfully follow user_brief, attached template screenshots/HTML, and uploaded color palette images first. Reuse shared_css classes from design_brief.shared_css_classes identically across every page (shell, navbar/sidebar, cards, buttons, tables). If no specific style is stated, use crisp shadcn/ui aesthetics (1px hairline border, layered elevation, intentional whitespace, responsive Desktop/Tablet/Mobile breakpoints). Do NOT force preset kit classes (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*)."
        : "5. STYLE + MASTER COMPONENTS + PALETTE: build with ui_style.kit classes (.nb-*, .cl-*, .gl-*, .mx-*, .nm-* or .vk-*) while reusing project shared_css classes (if defined in design_brief.shared_css_classes) for unified navigation/shell layout, preserving background_pattern and icons from ui_style.kit.icon_library. Maintain clean responsive breakpoints across Desktop/Tablet/Mobile.",
      "6. INTERACTIVE BUTTONS MANDATORY: every action control MUST be a semantic <button type=\"button|submit\" class=\"vk-btn ...\">, <input type=\"submit|button\" class=\"vk-btn ...\">, or <a href=\"#\" data-link=\"page_key\"> (never passive <div>/<span> fake buttons).",
      "7. Semantics & accessibility: exactly one <h1>, ordered headings, <nav>, <main>, alt on images, <label>/aria-label on inputs, contrast >= 4.5:1.",
      '8. States: mark empty/loading/error/success blocks with data-state="empty|loading|error|success".',
      '9. Inter-page & modal links: every navigation link/button or redirect <form> MUST target an existing page from design_brief.available_pages (<a href="#" data-link="page_key">, <button type="button" data-link="page_key">, or <form data-link="page_key">), and every in-page modal trigger MUST point to #modal-... via href or data-link.',
      "10. Realistic copy derived from PRD context; mark example values with data-sample. FORBIDDEN: lorem ipsum, invented testimonials/avatars/client logos, or fabricated stats/compliance claims (e.g. 10K+ users, 99.9% uptime, SOC 2).",
      platform === "mobile"
        ? '11. Mobile platform: wrap screen in <div class="vk-screen"> with padding-top: var(--vk-safe-top) and padding-bottom: var(--vk-safe-bottom); bottom nav <= 5 items (<nav class="vk-bottom-nav">); touch targets >= 44px; single column; no hover-only dependency.'
        : platform === "both"
          ? '11. Multi-platform ("both"): inspect work.page.platform on each claimed page. For "web" pages use responsive layout (360px to 1440px, max width ~1200px, top/side nav, :hover/:focus-visible); for "mobile" pages wrap in <div class="vk-screen"> with padding-top: var(--vk-safe-top) & padding-bottom: var(--vk-safe-bottom), bottom nav <= 5 items (<nav class="vk-bottom-nav">), touch targets >= 44px, single column.'
          : "11. Web platform: responsive layout (360px to 1440px), max content width ~1200px, top or side navigation, :hover/:focus-visible interactive polish.",
      isCustomStyle
        ? '12. MOTION DISCIPLINE (vk-motion-runtime): use data-vk-reveal="words" on key headings and .vk-card/.vk-stat on cards for subtle Motion/GSAP/Lenis transitions alongside lightweight CSS transitions (140-240ms). Animate ONLY transform, opacity, color, background-color, border-color, box-shadow; guard hover transforms with @media (hover: hover) and (pointer: fine); always respect prefers-reduced-motion.'
        : "12. EFFECT BUDGET & MOTION STACK: respect ui_style.kit.effect_budget and ui_style.kit.motion_stack (GSAP + ScrollTrigger word reveals, Motion card entrance/hover, Lenis smooth scroll calibrated to ui_style). In HTML previews (no <script>), mark reveal headings with data-vk-reveal=\"words\" and use .vk-card/.vk-stat. Animate ONLY transform, opacity, color, background-color, border-color, box-shadow; never animate width, height, or letter-spacing; guard hover transforms with @media (hover: hover) and (pointer: fine); always respect prefers-reduced-motion.",
      "13. CRUD MODALS & FORMS: whenever a page provides Create, Update, or Delete actions (<= 5 fields), build separate .vk-modal + .vk-form-grid dialogs for Create (#modal-tambah-... with empty/placeholder inputs), Update (#modal-ubah-... with realistic prefilled row values), and Delete (#modal-hapus-... using .vk-modal.vk-confirm naming the item, consequence, danger button, and Cancel). Connect every Create/Update/Delete trigger via href=\"#modal-...\" or data-link=\"#modal-...\"; every modal needs aria-labelledby + visible close control.",
      "14. ANTI-SLOP & IMPECCABLE CRAFT (L33-L38): avoid nested cards (cards inside cards), avoid decorative colored left stripes on non-status containers, remove redundant eyebrow pills above <h1> and decorative pulsing dots, never use cliché fake identities (John Doe, Sarah Chen, Acme Corp, johndoe@example.com), set explicit width/height or aspect-ratio on every <img>, and in Custom Mode avoid default purple-blue gradients or making cards/inputs pill-shaped.",
      ...(isCustomStyle
        ? [
            "15. OPEN SANDBOX MODE (opt-in): only when design_brief.sandbox_mode === \"open_sandbox\", you may additionally send React/Three.js TSX via save_design_page.sandbox_code (ESM imports mapped via design_brief.sandbox_dependencies, zero eval/document.cookie/untrusted CDN) while ALWAYS supplying a valid static html snapshot for fast canvas preview and ZIP export.",
          ]
        : []),
    ].join("\n");
  }

  return [
    "1. Kirim fragmen <body> (boleh disertai satu atau beberapa blok <style>). Tidak perlu <html>/<head>.",
    "2. DILARANG: <script>, atribut on*, javascript:, <iframe>/<object>/<embed>/<base>/<meta>, <form action>, @import, url() eksternal, <link>, <img src> eksternal.",
    isCustomStyle
      ? "3. Gambar & ikon (Mode Bebas): gunakan ikon SVG inline bersih bergaya Lucide (viewBox=\"0 0 24 24\", stroke=\"currentColor\", stroke-width=\"2\", stroke-linecap=\"round\", stroke-linejoin=\"round\") atau data: URI; elemen grafik vektor aman (<ellipse>, <radialGradient>, <clipPath>, <mask>, <text>, <tspan>) didukung; foto diganti blok placeholder bertoken desain (tanpa URL eksternal)."
      : "3. Gambar & ikon: SVG inline atau data: URI; elemen grafik vektor aman (<ellipse>, <radialGradient>, <clipPath>, <mask>, <text>, <tspan>) didukung; foto diganti blok placeholder bergaya memakai token desain.",
    isCustomStyle
      ? "4. Warna/ukuran (Mode Bebas): gunakan variabel var(--vk-*) (diisi dari custom_palette/foundation serta typography pilihan) bersama CSS kustom, hex, gradien, radius, dan tipografi sesuai teks arahan, gambar contoh template, dan gambar palet user. Jarak kelipatan 4px; terapkan tabular-nums pada angka/harga."
      : "4. Warna/ukuran: gunakan variabel var(--vk-*) untuk warna & font fondasi (rgba/gradient diperbolehkan seperlunya mengikuti resep gaya UI). Jarak kelipatan 4px. Radius dari --vk-radius-* / --vk-btn-radius; terapkan tabular-nums pada angka/harga.",
    isCustomStyle
      ? "5. GAYA BEBAS / KUALITAS FIGMA & MASTER COMPONENTS: ikuti user_brief, gambar/HTML contoh template, dan gambar palet warna user sebagai prioritas utama. Gunakan kembali kelas dari design_brief.shared_css_classes secara identik di setiap halaman (shell, navbar/sidebar, kartu, tombol, tabel). Jika user tidak menyebut gaya spesifik, pakai estetika clean bergaya shadcn/ui (border 1px halus, hierarki elevasi jelas, breakpoint responsif Desktop/Tablet/Ponsel). JANGAN memaksakan kelas kit preset (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*)."
      : "5. GAYA + MASTER COMPONENTS + PALET: bangun dengan kelas ui_style.kit (.nb-*, .cl-*, .gl-*, .mx-*, .nm-* atau .vk-*), gunakan kelas shared_css proyek (bila tersedia di design_brief.shared_css_classes) untuk keseragaman shell/navigasi lintas layer, patuhi background_pattern aktif, dan pakai ikon dari ui_style.kit.icon_library. Lengkapi breakpoint responsif Desktop/Tablet/Ponsel.",
    "6. WAJIB TOMBOL INTERAKTIF: setiap tombol aksi WAJIB memakai <button type=\"button|submit\" class=\"vk-btn ...\">, <input type=\"submit|button\" class=\"vk-btn ...\">, atau <a href=\"#\" data-link=\"page_key\"> (DILARANG membuat tombol palsu dari <div>/<span> pasif).",
    "7. Semantik & aksesibilitas: tepat satu <h1>, heading berurutan, <nav>, <main>, alt pada gambar, <label>/aria-label pada input, kontras >= 4.5:1.",
    '8. State: tandai blok kosong/memuat/galat/sukses dengan data-state="empty|loading|error|success".',
    '9. Tautan & navigasi antarhalaman/modal: setiap tombol/tautan navigasi dan <form> pengalih halaman WAJIB mengarah ke halaman valid pada design_brief.available_pages (<a href="#" data-link="page_key">, <button type="button" data-link="page_key">, atau <form data-link="page_key">), sedangkan pemicu modal WAJIB mengarah ke #modal-....',
    "10. Konten Bahasa Indonesia nyata dari konteks PRD; tandai nilai contoh dengan atribut data-sample. DILARANG: lorem ipsum, testimoni/avatar/logo klien karangan, serta statistik atau klaim kepatuhan palsu (mis. 10K+ pengguna, 99,9% uptime, SOC 2).",
    platform === "mobile"
      ? '11. Platform Mobile: bungkus layar dalam <div class="vk-screen"> dengan padding atas var(--vk-safe-top) dan bawah var(--vk-safe-bottom); navigasi bawah maks. 5 item (<nav class="vk-bottom-nav">); area sentuh >= 44px; satu kolom; tetap interaktif saat disentuh.'
      : platform === "both"
        ? '11. Multi-Platform ("both"): periksa work.page.platform tiap halaman. Halaman "web" memakai tata letak responsif (360px-1440px, maks. ~1200px, navigasi atas/samping, :hover/:active/:focus-visible); halaman "mobile" wajib dibungkus <div class="vk-screen"> dengan safe-area var(--vk-safe-top)/var(--vk-safe-bottom), navigasi bawah maks. 5 item (<nav class="vk-bottom-nav">), area sentuh >= 44px, satu kolom.'
        : "11. Platform Web: tata letak responsif (360px sampai 1440px), lebar konten maks. ~1200px, navigasi atas/samping, lengkapi efek :hover/:active/:focus-visible pada tombol & tautan.",
    isCustomStyle
      ? '12. DISIPLIN GERAK (vk-motion-runtime): tandai judul utama dengan data-vk-reveal="words" dan kartu dengan .vk-card/.vk-stat agar transisi halus Motion/GSAP/Lenis aktif, dipadukan transisi CSS ringan (140-240ms). Animasikan HANYA transform, opacity, color, background-color, border-color, box-shadow; bungkus hover transform dalam @media (hover: hover) and (pointer: fine); selalu hormati prefers-reduced-motion.'
      : "12. ANGGARAN EFEK & MOTION STACK: patuhi ui_style.kit.effect_budget dan ui_style.kit.motion_stack (GSAP + ScrollTrigger judul per kata, Motion masuk & hover kartu, Lenis smooth scroll yang dikalibrasi ke ui_style). Pada pratinjau HTML (tanpa <script>), tandai judul dengan data-vk-reveal=\"words\" dan pakai .vk-card/.vk-stat. Animasikan HANYA transform, opacity, color, background-color, border-color, box-shadow; dilarang menganimasikan width/height/letter-spacing; bungkus hover transform dalam @media (hover: hover) and (pointer: fine); selalu hormati prefers-reduced-motion.",
    "13. MODAL & FORM CRUD: apabila halaman memiliki aksi Tambah (Create), Ubah (Update), atau Hapus (Delete) dengan <= 5 field, WAJIB buat dialog .vk-modal + .vk-form-grid terpisah untuk Tambah (#modal-tambah-... berisi input kosong), Ubah (#modal-ubah-... berisi nilai contoh terisi/prefilled), dan konfirmasi Hapus (#modal-hapus-... memakai .vk-modal.vk-confirm yang menyebut objek, konsekuensi, tombol bahaya spesifik, dan tombol Batal). Hubungkan setiap tombol pemicu dengan href=\"#modal-...\" atau data-link=\"#modal-...\", serta lengkapi aria-labelledby dan tombol tutup.",
    "14. KUALITAS ANTI-SLOP & IMPECCABLE (L33-L38): dilarang menaruh kartu di dalam kartu (nested cards), hindari garis aksen vertikal dekoratif di kiri kartu non-status, hapus pil eyebrow redundan di atas <h1> serta dot berdenyut dekoratif, dilarang memakai data fiktif klise (John Doe, Sarah Chen, Acme Corp, johndoe@example.com), beri atribut width/height atau aspect-ratio pada setiap <img>, dan di Mode Bebas hindari gradien biru-ungu default maupun kontainer/kartu berbentuk pill penuh.",
    ...(isCustomStyle
      ? [
          "15. MODE OPEN SANDBOX (opsional): hanya jika design_brief.sandbox_mode === \"open_sandbox\", Anda boleh menyertakan komponen React/Three.js TSX pada parameter save_design_page.sandbox_code (impor ESM sesuai design_brief.sandbox_dependencies, tanpa eval/document.cookie/CDN tak dikenal) sambil TETAP wajib mengirim html snapshot untuk grid kanvas cepat dan ekspor ZIP.",
        ]
      : []),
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
  if (platform === "both") {
    return [
      "Mode Multi-Platform (Web + Mobile): setiap halaman memiliki platform eksplisit ('web' atau 'mobile') dengan token & DESIGN.md terpadu.",
      "Halaman Web: Desktop 1440x900 / Tablet 768x1024 / Ponsel 390x844, navigasi atas/samping, grid 12 kolom / flex responsif, state :hover/:active/:focus-visible/:disabled.",
      "Halaman Mobile: 390x844 / 360x800 + safe area (var(--vk-safe-top)/var(--vk-safe-bottom)), satu kolom, tab bawah <= 5 item, area sentuh >= 44px.",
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
      "Read the PRD (user_flow, core_features, requirements, database_schema, architecture) and feature structure. Define pages/screens for the main user flows and match form fields/tables/statuses to database_schema.",
      "One page = one clear purpose. Every Phase 1 feature MUST be covered by at least one page.",
      'Limits: Web 1-30 pages, Mobile 1-25 screens, Both (Web + Mobile) 1-50 total (max 30 Web + 25 Mobile; specify platform: "web" | "mobile" per page on "both"). For large plans, save core pages via save_design_plan and append additional waves via add_design_pages (1-20/call).',
      "For Figma-grade cross-page consistency (Custom Mode & Preset Styles): optionally include typography (display/body/mono from curated_fonts) and shared_css (project Master Component CSS for navbar/sidebar/cards/buttons/tables), plus custom_palette when extracting colors in Custom Mode.",
      "Call save_design_plan. DO NOT draft pages before the user approves the plan.",
    ];
  }
  return [
    "Baca PRD (user_flow, core_features, requirements, database_schema, architecture) dan struktur fitur. Tentukan halaman/layar yang membentuk alur utama pengguna serta sesuaikan field form/tabel/status dengan database_schema.",
    "Satu halaman = satu tujuan jelas. Semua fitur Fase 1 WAJIB tercakup minimal satu halaman.",
    'Batas kapasitas: Web 1-30 halaman, Mobile 1-25 layar, Both (Web + Mobile) 1-50 total (maks 30 Web + 25 Mobile; cantumkan platform: "web" | "mobile" per halaman pada mode both). Untuk puluhan halaman, simpan halaman inti dulu lewat save_design_plan lalu tambahkan gelombang lanjutan via add_design_pages (1-20/panggilan).',
    "Agar konsistensi lintas layer menyamai Master Components Figma (Mode Bebas maupun 6 Gaya Preset): opsional sertakan typography (display/body/mono dari curated_fonts) dan shared_css (CSS komponen bersama proyek: navbar/sidebar/kartu/tombol/tabel), serta custom_palette jika mengekstrak palet referensi di Mode Bebas.",
    "Panggil save_design_plan. Jangan membuat halaman sebelum user menyetujui rencana.",
  ];
}

export function getDesignContextNextSteps(params: {
  status: "planning" | "plan_ready" | "building" | "done";
  projectId: string;
  designUrl: string;
  language?: string;
  isCustomStyle?: boolean;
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
            "For global color palette, color_mode, typography, radius, effect_level, or shared_css revisions across all screens, call update_design_tokens so Canvas, Acuan Gaya Desain, DESIGN.md, and Task handoff stay synchronized.",
            params.isCustomStyle
              ? "Ensure every page follows user_brief/references, reuses shared_css Master Component classes, applies crisp typography & Lucide-style SVGs, and includes semantic interactive states."
              : "Ensure every page blends the Foundation palette/typography with ui_style visual_traits, project shared_css classes, and interactive button states.",
          ]
        : [
            `Panggil get_next_design_work dengan project_id "${params.projectId}" untuk mengambil tugas revisi atau draft halaman berikutnya.`,
            "Untuk revisi palet warna, color_mode, tipografi, radius, effect_level, atau shared_css secara global di seluruh layar, panggil update_design_tokens agar Canvas, modal Acuan Gaya Desain, DESIGN.md, dan handoff Task tetap sinkron.",
            params.isCustomStyle
              ? "Pastikan setiap halaman mengikuti user_brief/referensi, memakai kembali kelas Master Component dari shared_css, tipografi rapi, ikon SVG Lucide konsisten, serta tombol interaktif semantik."
              : "Pastikan setiap halaman memadukan palet/font Foundation + ciri gaya ui_style + kelas shared_css proyek + tombol interaktif (:hover/:active/:focus-visible).",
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

export function getDraftWorkNextSteps(
  language?: string,
  options?: { isCustomStyle?: boolean },
): string[] {
  const isCustomStyle = Boolean(options?.isCustomStyle);
  if (language === "en") {
    if (isCustomStyle) {
      return [
        "Build HTML for this page following context.html_contract, DESIGN.md, work.design_brief (user_brief, attached template/palette references, and semantic interactive buttons), as well as work.linked_features (sub_features) and work.relevant_prd.",
        "Render all planned sections in order using realistic copy, var(--vk-*) tokens alongside custom CSS/hex/typography matching your references, semantic interactive buttons with data-link pointing to work.design_brief.available_pages, and separate .vk-modal dialogs for Create/Update/Delete actions.",
        'Mark each planned state with data-state="empty|loading|error|success".',
        "Call save_design_page, fix any lint warnings (including L18 interactive buttons) if needed (max 2 rounds), then call get_next_design_work.",
      ];
    }
    return [
      "Build HTML for this page following context.html_contract, DESIGN.md, work.design_brief (Foundation + UI Style + interactive buttons), as well as work.linked_features (sub_features) and work.relevant_prd.",
      "Render all planned sections in order using realistic copy, ONLY var(--vk-*) tokens (plus style recipe gradients/shadows), semantic interactive buttons with data-link pointing to work.design_brief.available_pages, and separate .vk-modal dialogs for Create/Update/Delete actions.",
      'Mark each planned state with data-state="empty|loading|error|success".',
      "Call save_design_page, fix any lint warnings (including L18 interactive buttons) if needed (max 2 rounds), then call get_next_design_work.",
    ];
  }
  if (isCustomStyle) {
    return [
      "Buat HTML untuk halaman ini mengikuti KONTRAK HTML, DESIGN.md, work.design_brief (user_brief, lampiran referensi template/palet, serta tombol interaktif), serta work.linked_features (sub_features) dan work.relevant_prd.",
      "Wujudkan semua sections sesuai urutan rencana dengan teks realistis, variabel var(--vk-*) bersama CSS/hex/tipografi kustom sesuai referensi, tombol semantik interaktif (<button> / <a data-link=...>) yang terhubung ke work.design_brief.available_pages, serta form modal .vk-modal terpisah untuk Tambah/Ubah/Hapus.",
      'Tandai tiap state yang direncanakan dengan data-state="empty|loading|error|success".',
      "Panggil save_design_page, perbaiki peringatan lint (termasuk L18 tombol interaktif) bila perlu (maks. 2 putaran), lalu panggil get_next_design_work.",
    ];
  }
  return [
    "Buat HTML untuk halaman ini mengikuti KONTRAK HTML, DESIGN.md, work.design_brief (padukan Foundation + UI Style + tombol interaktif), serta work.linked_features (sub_features) dan work.relevant_prd.",
    "Wujudkan semua sections sesuai urutan rencana dengan teks realistis, variabel var(--vk-*), tombol semantik interaktif (<button> / <a data-link=...>) yang terhubung ke work.design_brief.available_pages, serta form modal .vk-modal terpisah untuk Tambah/Ubah/Hapus.",
    'Tandai tiap state yang direncanakan dengan data-state="empty|loading|error|success".',
    "Panggil save_design_page, perbaiki peringatan lint (termasuk L18 tombol interaktif) bila perlu (maks. 2 putaran), lalu panggil get_next_design_work.",
  ];
}

export function getReviseWorkNextSteps(language?: string): string[] {
  if (language === "en") {
    return [
      'Read every open user comment (element vk_id + text) and inspect any comment.attachments (multimodal image blocks in tool content, extracted document text_content, or resource_uri), along with work.linked_features and work.relevant_prd. If element.vk_id is "frame", apply the revision to the whole screen rather than looking for data-vk-id="frame" in HTML. Preserve work.design_brief (Foundation + UI Style + interactive buttons) while changing ONLY what was requested.',
      "If the comment requests a global color/palette, light/dark color_mode, typography, radius, effect_level, or shared_css change, call update_design_tokens first so Acuan Gaya Desain, DESIGN.md, and all Canvas screens stay synchronized (then re-save page HTML via save_design_page if needed).",
      "Save the updated HTML via save_design_page.",
      "Call resolve_design_comment for each addressed comment with a concise note of what changed.",
      "Then call get_next_design_work for the next pending item.",
    ];
  }
  return [
    'Baca seluruh komentar terbuka dari user (elemen vk_id + teks) serta periksa comment.attachments bila ada (blok gambar multimodal, text_content dokumen/kode, atau resource_uri), bersama work.linked_features dan work.relevant_prd. Jika element.vk_id bernilai "frame", terapkan revisi pada keseluruhan layar (bukan mencari atribut data-vk-id="frame" di HTML). Pertahankan paduan work.design_brief (Foundation + UI Style + tombol interaktif) dan ubah HANYA yang diminta.',
    "Jika komentar meminta perubahan global pada warna/palet, mode terang/gelap (color_mode), tipografi, radius, tingkat efek, atau shared_css, panggil update_design_tokens terlebih dahulu agar Acuan Gaya Desain, DESIGN.md, dan seluruh layar Canvas otomatis tersinkronisasi (lalu perbarui HTML halaman via save_design_page bila perlu).",
    "Simpan versi baru lewat save_design_page.",
    "Panggil resolve_design_comment untuk setiap komentar yang sudah dikerjakan beserta catatan singkat perubahannya.",
    "Setelah itu panggil get_next_design_work.",
  ];
}

export function buildUncoveredLaterPhaseStep(
  language: string | undefined,
  uncoveredLaterPhase: ReadonlyArray<{ key: string; title: string; phase: number }>,
  options?: { designStatus?: "planning" | "plan_ready" | "building" | "done" },
): string | null {
  if (uncoveredLaterPhase.length === 0) return null;
  const labelList = uncoveredLaterPhase
    .map((f) => `${f.key} (Fase ${f.phase})`)
    .join(", ");
  const isDone = options?.designStatus === "done";
  if (language === "en") {
    return isDone
      ? `Note: ${uncoveredLaterPhase.length} Phase 2-4 structure feature(s) do not have DesignKit pages yet (${labelList}). Confirm with the user whether to defer them, or ask them to click "Lanjutkan revisi" first so status returns to "building" before calling add_design_pages.`
      : `Note: ${uncoveredLaterPhase.length} Phase 2-4 structure feature(s) do not have DesignKit pages yet (${labelList}). Confirm with the user whether to defer them or add pages now via add_design_pages.`;
  }
  return isDone
    ? `Catatan: ${uncoveredLaterPhase.length} fitur Fase 2-4 di Struktur belum punya halaman DesignKit (${labelList}). Konfirmasi ke user apakah ditunda, atau minta user menekan "Lanjutkan revisi" dulu agar status kembali "building" sebelum menambah halaman via add_design_pages.`
    : `Catatan: ${uncoveredLaterPhase.length} fitur Fase 2-4 di Struktur belum punya halaman DesignKit (${labelList}). Konfirmasi ke user apakah ditunda atau perlu ditambahkan lewat add_design_pages.`;
}

export function buildDesignSyncStep(params: {
  language?: string;
  designUrl: string;
  status: "planning" | "plan_ready" | "building" | "done";
  structureChanged: boolean;
  prdChanged: boolean;
  uncoveredPhase1Keys: readonly string[];
}): string {
  const isEn = params.language === "en";
  const parts: string[] = [];
  if (params.structureChanged) {
    parts.push(isEn ? "Feature Structure updated" : "Struktur Fitur diperbarui");
  }
  if (params.prdChanged) {
    parts.push(isEn ? "PRD updated" : "PRD diperbarui");
  }
  if (params.uncoveredPhase1Keys.length > 0) {
    parts.push(
      isEn
        ? `unlinked Phase 1 feature(s): ${params.uncoveredPhase1Keys.join(", ")}`
        : `fitur Fase 1 belum tercakup: ${params.uncoveredPhase1Keys.join(", ")}`,
    );
  }
  const summary = parts.join("; ");
  if (isEn) {
    if (params.status === "done") {
      return `Upstream sync notice (${summary}): call get_design_context to review changes, ask the user to select affected pages via "Lanjutkan revisi" at ${params.designUrl} so status returns to "building", then revise via get_next_design_work or add missing pages via add_design_pages.`;
    }
    return `Upstream sync notice (${summary}): call get_design_context and align the plan/pages via save_design_plan, add_design_pages, or save_design_page.`;
  }
  if (params.status === "done") {
    return `Peringatan sinkronisasi hulu (${summary}): panggil get_design_context untuk meninjau perubahan, minta user menekan "Lanjutkan revisi" di ${params.designUrl} (pilih halaman terdampak) terlebih dahulu agar status kembali "building", lalu kerjakan revisi via get_next_design_work atau tambah halaman baru via add_design_pages.`;
  }
  return `Peringatan sinkronisasi hulu (${summary}): panggil get_design_context lalu selaraskan rencana/halaman lewat save_design_plan, add_design_pages, atau save_design_page.`;
}
