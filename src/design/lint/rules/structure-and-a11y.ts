import type { LintAnalysisContext, LintBuckets } from "@/design/lint/context";
import { MAX_HTML_BYTES, PLACEHOLDER_RE } from "@/design/lint/helpers";

export function applyStructureAndA11yRules(
  ctx: LintAnalysisContext,
  buckets: LintBuckets,
): void {
  const { params } = ctx;
  const { errors, warnings, info } = buckets;

  const bytes = params.rawHtmlBytes ?? Buffer.byteLength(params.html, "utf8");
  if (bytes > MAX_HTML_BYTES) {
    errors.push({
      rule: "L01",
      message: `Ukuran HTML (${bytes} byte) melebihi batas 200 KB.`,
      count: 1,
      hint: "Ringkas markup atau SVG inline agar total HTML ≤ 200 KB.",
    });
  }
  if (params.visibleText.trim().length < 50) {
    errors.push({
      rule: "L01",
      message: "Isi teks terlihat terlalu sedikit (< 50 karakter).",
      count: 1,
      hint: "Wujudkan seluruh sections dengan teks nyata sesuai PRD.",
    });
  }

  // L10: exactly one h1 & no skipped heading levels
  const h1Count = ctx.headings.filter((h) => h === 1).length;
  let skippedLevel = false;
  for (let i = 1; i < ctx.headings.length; i += 1) {
    if (ctx.headings[i]! - ctx.headings[i - 1]! > 1) {
      skippedLevel = true;
      break;
    }
  }
  if (h1Count !== 1 || skippedLevel) {
    warnings.push({
      rule: "L10",
      message:
        h1Count !== 1
          ? `Ditemukan ${h1Count} elemen <h1> (seharusnya tepat satu).`
          : "Urutan level heading melompat (mis. h1 langsung ke h3).",
      count: 1,
      hint: "Gunakan tepat satu <h1> untuk judul utama dan urutkan heading h1 → h2 → h3.",
    });
  }

  // L11: placeholder copy (hard blocker: lorem ipsum dummy text)
  if (PLACEHOLDER_RE.test(params.visibleText)) {
    errors.push({
      rule: "L11",
      message: "Terdeteksi teks placeholder dummy (seperti lorem ipsum).",
      count: 1,
      hint: "Ganti semua teks lorem ipsum/placeholder dummy dengan teks nyata sesuai konteks PRD.",
    });
  }

  // L15: planned states missing [data-state]
  for (const state of params.plannedStates) {
    if (!ctx.foundStates.has(state)) {
      warnings.push({
        rule: "L15",
        message: `State '${state}' pada rencana belum ditemukan sebagai [data-state="${state}"].`,
        count: 1,
        hint: `Tambahkan blok UI dengan atribut data-state="${state}".`,
      });
    }
  }

  // L16: accessibility basics
  const a11yCount =
    ctx.imgWithoutAlt + ctx.inputWithoutLabel + ctx.buttonWithoutText;
  if (a11yCount > 0) {
    warnings.push({
      rule: "L16",
      message: `${a11yCount} elemen belum memenuhi aksesibilitas dasar (alt/label/teks tombol).`,
      count: a11yCount,
      hint: "Lengkapi alt pada <img>, <label>/aria-label pada input, dan teks/aria-label pada <button>.",
    });
  }

  // L17: mobile checks
  if (ctx.mobileNavTooMany > 0 || ctx.mobileSmallTouchTargets > 0) {
    warnings.push({
      rule: "L17",
      message:
        "Pelanggaran aturan Mobile (navigasi bawah > 5 item atau target sentuh < 44px).",
      count: ctx.mobileNavTooMany + ctx.mobileSmallTouchTargets,
      hint: "Batasi navigasi bawah maks. 5 item dan pastikan tinggi tombol/tautan minimal 44px.",
    });
  }

  // L21: info for sanitized items (+ warning when malformed CSS was dropped)
  if (params.sanitized.length > 0) {
    const totalRemoved = params.sanitized.reduce((acc, s) => acc + s.count, 0);
    info.push({
      rule: "L21",
      message: `${totalRemoved} elemen/atribut/sumber eksternal dibersihkan oleh sanitizer.`,
      count: totalRemoved,
      hint: "Hindari skrip, atribut on*, dan URL eksternal sesuai kontrak HTML.",
    });
    const invalidCssCount = params.sanitized
      .filter(
        (s) => s.removed === "invalid-css" || s.removed === "style-invalid-css",
      )
      .reduce((acc, s) => acc + s.count, 0);
    if (invalidCssCount > 0) {
      warnings.push({
        rule: "L21",
        message: `${invalidCssCount} blok/atribut CSS gagal di-parse dan dibuang oleh sanitizer (kemungkinan syntax error atau CSS Nesting tak didukung).`,
        count: invalidCssCount,
        hint: "Tulis aturan CSS standar datar tanpa syntax error agar seluruh styling tidak dibuang sanitizer.",
      });
    }
  }

  // L27: Modal / CRUD accessibility & confirm cancel
  if (ctx.modalCrudViolations > 0) {
    warnings.push({
      rule: "L27",
      message: `${ctx.modalCrudViolations} pelanggaran aksesibilitas modal/CRUD (tanpa judul berlabel aria-labelledby, tanpa kontrol tutup, atau konfirmasi hapus tanpa tombol Batal).`,
      count: ctx.modalCrudViolations,
      hint: "Lengkapi .vk-modal dengan aria-labelledby, tombol Tutup (#vk-close), dan tombol Batal pada .vk-confirm.",
    });
  }

  // L28: Readability & typographic hierarchy
  if (ctx.readabilityViolations > 0) {
    warnings.push({
      rule: "L28",
      message: `${ctx.readabilityViolations} pelanggaran keterbacaan (lebar baca > 75ch atau line-height paragraf < 1.4).`,
      count: ctx.readabilityViolations,
      hint: "Jaga lebar kolom baca <= 68ch dan line-height teks isi >= 1.5.",
    });
  }

  // L32: Responsive & layout craft check for multi-breakpoint web screens
  const combinedCss = `${params.cssText}\n${params.sharedCss ?? ""}`;
  const hasResponsiveCss =
    /@media\b/i.test(combinedCss) ||
    /\bauto-(?:fit|fill)\b|\bclamp\s*\(/i.test(combinedCss);
  const hasResponsiveKitGrid = [
    "vk-grid",
    "vk-split",
    "nb-grid",
    "cl-grid",
    "gl-grid",
    "mx-grid",
    "nm-grid",
  ].some((cls) => ctx.usedHtmlClasses.has(cls));
  if (
    params.platform === "web" &&
    params.visibleText.trim().length >= 300 &&
    !hasResponsiveCss &&
    !hasResponsiveKitGrid
  ) {
    warnings.push({
      rule: "L32",
      message:
        "Layout Web belum mendefinisikan breakpoint responsif (@media, auto-fit/auto-fill, clamp(), atau grid responsif kit).",
      count: 1,
      hint: "Tambahkan @media (max-width: ...) atau CSS Grid auto-fit/minmax() agar halaman rapi di Desktop 1440px, Tablet 768px, dan Ponsel 390px.",
    });
  }
}
