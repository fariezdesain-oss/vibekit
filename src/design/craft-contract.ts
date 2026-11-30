import {
  CRAFT_GUIDE_URI_PREFIX,
  type CraftGuideTopic,
} from "@/design/craft-guides";
import type { StyleDial } from "@/design/styles/kit/types";
import type { DesignSurfaceMode } from "@/lib/schemas/design";

const OPERATE_PAGE_RE =
  /\b(dashboard|admin|kasir|pos|stok|inventaris|produk|transaksi|laporan|report|settings|pengaturan|profil|profile|auth|login|register|daftar|crud|tabel|table|order|pesanan|invoice|faktur|checkout|keranjang|cart|akun|account|manage|manajemen)\b/i;

const READ_PAGE_RE =
  /\b(docs|dokumentasi|artikel|article|blog|detail|panduan|guide|faq|bantuan|help|syarat|terms|kebijakan|privacy|changelog|riwayat|wiki)\b/i;

const EXPERIENCE_PAGE_RE =
  /\b(portfolio|portofolio|galeri|gallery|showcase|studio|karya|pameran|canvas|lookbook|story)\b/i;

/**
 * Infers an Impeccable operational Surface Mode from page metadata when no
 * explicit `surface_mode` was provided in `tokens_override.pageSurfaceModes`.
 */
export function inferDesignSurfaceMode(page: {
  key?: string;
  title?: string;
  route?: string;
  purpose?: string;
}): DesignSurfaceMode {
  const combined = [
    page.key ?? "",
    page.route ?? "",
    page.title ?? "",
    page.purpose ?? "",
  ]
    .join(" ")
    .toLowerCase();

  if (OPERATE_PAGE_RE.test(combined)) {
    return "operate";
  }
  if (READ_PAGE_RE.test(combined)) {
    return "read";
  }
  if (EXPERIENCE_PAGE_RE.test(combined)) {
    return "experience";
  }
  return "persuade";
}

export function resolvePageSurfaceMode(params: {
  pageKey: string;
  explicitModes?: Readonly<Record<string, DesignSurfaceMode>> | null;
  page?: {
    key?: string;
    title?: string;
    route?: string;
    purpose?: string;
  };
}): DesignSurfaceMode {
  const explicit = params.explicitModes?.[params.pageKey];
  if (explicit) {
    return explicit;
  }
  return inferDesignSurfaceMode({
    key: params.page?.key ?? params.pageKey,
    title: params.page?.title,
    route: params.page?.route,
    purpose: params.page?.purpose,
  });
}

export function formatSurfaceModeLabel(mode: DesignSurfaceMode): string {
  switch (mode) {
    case "operate":
      return "Operate (Aplikasi & Data)";
    case "read":
      return "Read (Konten & Dokumentasi)";
    case "experience":
      return "Experience (Visual & Galeri)";
    case "persuade":
    default:
      return "Persuade (Landing & Konversi)";
  }
}

export function buildSurfaceModeGuidance(
  mode: DesignSurfaceMode,
  isCustomStyle: boolean,
  language: string = "id",
): string[] {
  const isEn = language === "en";
  if (mode === "operate") {
    return isEn
      ? [
          "Surface mode OPERATE: prioritize scannable density, fast keyboard/mouse operation, and the user's primary decision — omit tall marketing heroes.",
          "Place the deciding columns/metrics early; avoid nested cards (cards inside cards) and decorative colored left stripes.",
          "Ensure every table/list includes clear empty, loading, and error states ([data-state]) naming cause + next action (never bare 'No data').",
          isCustomStyle
            ? "Use tinted neutral surfaces with restrained accent color reserved for primary CTAs and active states."
            : "Keep surface styling consistent with active Style Kit classes and calm/readable data contrast.",
        ]
      : [
          "Mode permukaan OPERATE: utamakan kepadatan data yang mudah dipindai, kontrol kerja nyata, dan keputusan utama layar — hindari hero marketing tinggi.",
          "Letakkan kolom penentu keputusan di awal tabel/daftar; dilarang menaruh kartu di dalam kartu (nested cards) atau garis warna dekoratif di sisi kiri kartu.",
          "Sertakan state [data-state='empty'], [data-state='loading'], dan [data-state='error'] yang menyebut penyebab dan langkah berikutnya (bukan sekadar 'Tidak ada data').",
          isCustomStyle
            ? "Gunakan permukaan netral bernuansa (tinted neutrals) dan simpan warna aksen khusus untuk CTA utama serta status aktif."
            : "Gunakan kelas Style Kit aktif untuk kontrol/tabel sambil menjaga kontras teks dan area baca tetap tenang.",
        ];
  }

  if (mode === "read") {
    return isEn
      ? [
          "Surface mode READ: optimize cognitive flow and reading comfort with measure <= 68ch and paragraph line-height >= 1.5.",
          "Establish clear heading hierarchy (one h1, no skipped h2->h4 levels) and generous whitespace between logical sections.",
          "Avoid decorative badges, nested boxes, or distracting continuous motion.",
        ]
      : [
          "Mode permukaan READ: utamakan kenyamanan baca dengan lebar kolom <= 68ch dan line-height paragraf >= 1.5.",
          "Gunakan hierarki heading berurutan (tepat satu <h1>, tanpa level melompat) serta ruang kosong terstruktur antar-bagian.",
          "Hindari badge dekoratif, kotak bersarang, maupun animasi terus-menerus yang mengganggu fokus baca.",
        ];
  }

  if (mode === "experience") {
    return isEn
      ? [
          "Surface mode EXPERIENCE: give primary visual artifacts room to breathe while chrome stays quiet and purposeful.",
          "Maintain one clear focal point per viewport, explicit width/height or aspect-ratio on images, and smooth 120-360ms transitions respecting prefers-reduced-motion.",
        ]
      : [
          "Mode permukaan EXPERIENCE: beri ruang penuh bagi karya/visual utama sementara navigasi tetap ringkas dan terarah.",
          "Jaga satu titik fokus utama per layar, berikan ukuran width/height atau aspect-ratio eksplisit pada gambar, serta gerak 120-360ms yang menghormati prefers-reduced-motion.",
        ];
  }

  return isEn
    ? [
        "Surface mode PERSUADE: lead with one focal point, varied section rhythm (never repeat identical card grids), and product-specific CTAs (never 'Get Started' / 'Learn More').",
        "Zero fabricated stats (10K+ users, 99.9% uptime), zero fictional testimonials (John Doe / Sarah Chen), and zero eyebrow pill badges duplicating the H1.",
        isCustomStyle
          ? "Forbidden default blue-purple/purple-pink gradients; pair curated fonts with deliberate color hierarchy."
          : "Follow the active Style Kit DNA while keeping copy specific, honest, and backed by PRD facts.",
      ]
    : [
        "Mode permukaan PERSUADE: buka dengan satu titik fokus jelas, ritme komposisi bervariasi antar-bagian (jangan mengulang pola hero + 3 kartu identik), dan CTA spesifik produk (dilarang 'Mulai Sekarang' / 'Pelajari Lebih Lanjut').",
        "Dilarang menulis angka/statistik fiktif (10K+ pengguna, 99,9% uptime), nama/testimoni karangan (John Doe / Sarah Chen), maupun pill eyebrow di atas <h1>.",
        isCustomStyle
          ? "Hindari gradien biru-ungu default; padukan tipografi kurasi dan netral bernuansa dengan 1 aksen terarah."
          : "Terapkan DNA Style Kit pilihan sambil menjaga copywriting tetap spesifik, jujur, dan berbasis fakta PRD.",
      ];
}

export function buildCraftRulesDigest(params: {
  isCustomStyle: boolean;
  styleName?: string;
  dials?: { energy: StyleDial; rhythm: StyleDial; motion: StyleDial };
  designRead?: string | null;
  language?: string;
}): string[] {
  const isEn = params.language === "en";
  const dialLine = params.dials
    ? `ENERGY ${params.dials.energy} / RHYTHM ${params.dials.rhythm} / MOTION ${params.dials.motion}`
    : "ENERGY 2 / RHYTHM 2 / MOTION 1";

  const directionNote = params.isCustomStyle
    ? isEn
      ? "Mode Bebas applies full Anti-Slop + Impeccable visual rules: zero default purple-blue gradients, zero nested cards, use tinted neutrals + 1 deliberate accent."
      : "Mode Bebas menerapkan penuh aturan Anti-Slop + Impeccable: hindari gradien biru-ungu default, hindari nested card, gunakan netral bernuansa + 1 aksen terarah, dan ikon SVG bergaya Lucide yang relevan konten."
    : isEn
      ? `Style Direction (${params.styleName ?? "Preset Kit"}): keep authentic Style Kit DNA intact, while enforcing Anti-Slop + Impeccable contrast, real copy, anti-nested-card, and motion hygiene.`
      : `Arah Gaya Eksplisit (${params.styleName ?? "Kit Resmi"}): ciri visual asli kit tetap dipertahankan penuh, sedangkan Anti-Slop + Impeccable mengunci kontras, copy nyata, larangan kartu bersarang, aksesibilitas, dan disiplin gerak.`;

  const lines = isEn
    ? [
        ...(params.designRead?.trim()
          ? [`- **Design Read:** ${params.designRead.trim()}`]
          : []),
        `- **Target Dials:** \`${dialLine}\``,
        `- **Direction Contract:** ${directionNote}`,
        "- **Hard Bans (Save Rejected if Violated):** zero `lorem ipsum`, zero em dash (`U+2014`), zero fabricated trust/stats claims (`SOC 2`, `99.9% uptime`, `10K+`), and zero pages where all actions use fake `<div>`/`<span>` instead of `<button>`/`<a>`.",
        "- **Visual & Copy Craft (`L33`–`L38`):** no nested cards, no decorative colored left stripes, no redundant eyebrow pills above `<h1>`, no decorative pulsing dots, no fake identities (`John Doe`, `Acme Corp`), explicit `width`/`height` or `aspect-ratio` on `<img>`, and real empty/loading/error states.",
      ]
    : [
        ...(params.designRead?.trim()
          ? [`- **Design Read:** ${params.designRead.trim()}`]
          : []),
        `- **Dial Karakter:** \`${dialLine}\``,
        `- **Kontrak Arah Desain:** ${directionNote}`,
        "- **Hard Gate (Ditolak Otomatis saat `save_design_page`):** 0 teks `lorem ipsum`, 0 karakter em dash (`U+2014`), 0 klaim/angka kepercayaan fiktif (`SOC 2`, `99,9% uptime`, `10K+ pengguna`), dan dilarang memakai `<div>`/`<span>` palsu sebagai satu-satunya tombol halaman.",
        "- **Standar Craft (`L33`–`L38`):** dilarang menaruh kartu di dalam kartu (*nested cards*), dilarang memakai garis warna dekoratif di sisi kiri kartu, dilarang memasang badge pil dekoratif di atas `<h1>` atau titik berdenyut tanpa status nyata, dilarang memakai identitas/data karangan (`John Doe`, `Acme Corp`), serta wajib memberi ukuran `width`/`height` atau `aspect-ratio` pada `<img>`.",
      ];

  return lines;
}

export const HARD_GATE_SUMMARY_RULES = [
  "L01: HTML <= 200 KB dan teks terlihat >= 50 karakter.",
  "L11: Dilarang teks dummy lorem ipsum atau placeholder unfinished.",
  "L18 (Hard): Kontrol aksi wajib memakai <button> atau <a data-link>, dilarang seluruh halaman memakai div/span palsu.",
  "L22 (Hard pada 6 Gaya Resmi): Halaman harus memakai kelas Style Kit aktif (.nb-*/.cl-*/.gl-*/.mx-*/.nm-*/.vk-*).",
  "L25 (Hard): Dilarang karakter em dash (U+2014) dan klaim kepercayaan/statistik karangan (SOC 2, ISO 27001, 99.9% uptime, 10K+ users).",
] as const;

interface RevisionPresetGuideRule {
  tag: string;
  topic: CraftGuideTopic;
  id: string;
  en: string;
}

const REVISION_PRESET_GUIDES: readonly RevisionPresetGuideRule[] = [
  {
    tag: "Distill",
    topic: "layout",
    id: "Preset [Distill]: sederhanakan struktur dengan menghapus kartu bersarang, ornamentasi berlebih, serta perkuat hierarki fokus utama.",
    en: "Preset [Distill]: strip visual noise, eliminate nested cards or redundant ornament, and sharpen the primary focal hierarchy.",
  },
  {
    tag: "Polish",
    topic: "a11y",
    id: "Preset [Polish]: rapikan kesejajaran grid, konsistensi spasi, kontras, serta state hover, active, dan focus-visible pada tiap kontrol.",
    en: "Preset [Polish]: refine alignment, spacing consistency, contrast, and hover, active, and focus-visible states across interactive controls.",
  },
  {
    tag: "Bolder",
    topic: "surfaces",
    id: "Preset [Bolder]: perkuat skala judul utama, kontras hierarki, dan daya tarik titik fokus halaman sesuai karakter Mode Permukaan.",
    en: "Preset [Bolder]: amplify display scale, typographic hierarchy contrast, and primary focal clarity for the page surface mode.",
  },
  {
    tag: "Quieter",
    topic: "surfaces",
    id: "Preset [Quieter]: redam intensitas warna dekoratif, shadow berat, atau motion berlebih agar konten dan data lebih tenang dipindai.",
    en: "Preset [Quieter]: dial back decorative chroma, heavy shadows, and visual agitation so content and data scan calmly.",
  },
  {
    tag: "Typeset",
    topic: "typography",
    id: "Preset [Typeset]: rapikan hierarki heading h1-h3 tanpa level melompat, jaga lebar kolom baca <= 68ch, dan line-height >= 1.5.",
    en: "Preset [Typeset]: enforce sequential h1-h3 hierarchy without skipped levels, prose measure <= 68ch, and line-height >= 1.5.",
  },
  {
    tag: "Colorize",
    topic: "color",
    id: "Preset [Colorize]: selaraskan warna melalui token --vk-color-*, netral bernuansa, satu aksen terarah, dan kontras WCAG >= 4.5:1.",
    en: "Preset [Colorize]: unify palette using --vk-color-* tokens, tinted neutrals, one purposeful accent, and WCAG >= 4.5:1 contrast.",
  },
  {
    tag: "Layout",
    topic: "layout",
    id: "Preset [Layout]: perbaiki ritme spasi antar-bagian, variasi komposisi grid responsif, dan kestabilan reflow di 390px, 768px, serta 1440px.",
    en: "Preset [Layout]: improve section cadence, responsive grid variation, and reflow stability across 390px, 768px, and 1440px.",
  },
  {
    tag: "Clarify",
    topic: "copy",
    id: "Preset [Clarify]: ganti copy generik atau data klise dengan istilah domain spesifik serta lengkapi state empty, loading, dan error yang jelas.",
    en: "Preset [Clarify]: replace generic copy or filler names with domain-specific copy and informative empty, loading, and error states.",
  },
  {
    tag: "Audit",
    topic: "a11y",
    id: "Preset [Audit]: periksa urutan tab keyboard, focus-visible >= 3:1, label form eksplisit, ukuran sentuh >= 44px, dan nol horizontal overflow.",
    en: "Preset [Audit]: verify keyboard tab order, >= 3:1 focus-visible rings, explicit form labels, >= 44px tap targets, and zero horizontal overflow.",
  },
  {
    tag: "Harden",
    topic: "motion",
    id: "Preset [Harden]: uji teks sangat panjang, angka besar, daftar kosong, dialog konfirmasi, dan disiplin prefers-reduced-motion agar layout tetap kokoh.",
    en: "Preset [Harden]: stress-test long strings, large metrics, empty lists, confirmation dialogs, and prefers-reduced-motion compliance.",
  },
];

export interface RevisionPresetGuidanceResult {
  detectedPresets: string[];
  checklistItems: string[];
  recommendedGuideUris: string[];
}

/**
 * Scans open revision comments for bracketed Impeccable preset tags such as
 * `[Distill]` or `[Audit]` and maps them to actionable craft checklist items
 * plus the corresponding `vibekit://designkit/craft-guides/{topic}` URI.
 */
export function buildRevisionPresetGuidance(
  comments: ReadonlyArray<{ text: string }>,
  language: string = "id",
): RevisionPresetGuidanceResult {
  if (comments.length === 0) {
    return {
      detectedPresets: [],
      checklistItems: [],
      recommendedGuideUris: [],
    };
  }

  const isEn = language === "en";
  const detectedPresets: string[] = [];
  const checklistItems: string[] = [];
  const guideUriSet = new Set<string>();
  const seenTags = new Set<string>();

  for (const comment of comments) {
    const text = comment.text ?? "";
    if (!text) continue;
    for (const rule of REVISION_PRESET_GUIDES) {
      if (seenTags.has(rule.tag)) continue;
      const tagRe = new RegExp(`\\[${rule.tag}\\]`, "i");
      if (!tagRe.test(text)) continue;

      seenTags.add(rule.tag);
      detectedPresets.push(rule.tag);
      const uri = `${CRAFT_GUIDE_URI_PREFIX}${rule.topic}`;
      guideUriSet.add(uri);
      const body = isEn ? rule.en : rule.id;
      const guideSuffix = isEn
        ? `Guide: ${uri}`
        : `Panduan: ${uri}`;
      checklistItems.push(`${body} (${guideSuffix})`);
    }
  }

  return {
    detectedPresets,
    checklistItems,
    recommendedGuideUris: Array.from(guideUriSet),
  };
}
