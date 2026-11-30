import type { LintAnalysisContext, LintBuckets } from "@/design/lint/context";
import { extractCssClassNames } from "@/design/sanitize";

export function applyStyleAndContrastRules(
  ctx: LintAnalysisContext,
  buckets: LintBuckets,
): void {
  const { params } = ctx;
  const { errors, warnings } = buckets;

  if (!ctx.isCustomStyle && ctx.literalColors > 3) {
    warnings.push({
      rule: "L12",
      message: `${ctx.literalColors} warna literal (hex/rgb) dipakai di luar token --vk-*.`,
      count: ctx.literalColors,
      hint: "Gunakan variabel var(--vk-color-*) agar konsisten dengan fondasi desain.",
    });
  }
  if (ctx.non4Spacing > 5) {
    warnings.push({
      rule: "L13",
      message: `${ctx.non4Spacing} nilai jarak (padding/margin/gap) bukan kelipatan 4px.`,
      count: ctx.non4Spacing,
      hint: "Pakai var(--vk-space-1..8) untuk jarak kelipatan 4px.",
    });
  }
  if (ctx.tinyFonts > 0) {
    warnings.push({
      rule: "L14",
      message: `${ctx.tinyFonts} aturan font-size lebih kecil dari 12px.`,
      count: ctx.tinyFonts,
      hint: "Gunakan minimal var(--vk-text-xs) (12px) untuk label dan var(--vk-text-sm) (14px) untuk isi.",
    });
  }

  // L18: interactive button contract
  if (ctx.semanticInteractiveCount === 0 && ctx.nonSemanticFakeButtons > 0) {
    errors.push({
      rule: "L18",
      message: `Seluruh tombol halaman (${ctx.nonSemanticFakeButtons} elemen) memakai <div>/<span> palsu tanpa satu pun elemen interaktif semantik (<button> atau <a data-link=...>).`,
      count: ctx.nonSemanticFakeButtons,
      hint: 'Ubah semua elemen tombol palsu menjadi <button type="button|submit"> atau <a href="#" data-link="page_key"> dengan state :hover, :active, dan :focus-visible.',
    });
  } else {
    if (ctx.semanticInteractiveCount === 0) {
      warnings.push({
        rule: "L18",
        message:
          "Halaman belum memiliki tombol aksi interaktif semantik (<button> atau <a data-link=...>).",
        count: 1,
        hint: 'Tambahkan minimal satu tombol aksi <button type="button|submit"> atau <a href="#" data-link="page_key"> dengan CSS :hover dan :active.',
      });
    }
    if (ctx.nonSemanticFakeButtons > 0) {
      warnings.push({
        rule: "L18",
        message: `${ctx.nonSemanticFakeButtons} elemen <div>/<span> memakai kelas tombol tanpa elemen interaktif semantik.`,
        count: ctx.nonSemanticFakeButtons,
        hint: 'Ganti elemen tombol palsu tersebut menjadi <button type="button"> atau <a href="#" data-link="page_key"> agar dapat di-klik, difokus keyboard, dan disimulasikan.',
      });
    }
  }
  const allInteractiveUseKit =
    ctx.semanticInteractiveCount > 0 &&
    ctx.kitStyledInteractiveCount === ctx.semanticInteractiveCount;
  if (
    ctx.semanticInteractiveCount > 0 &&
    !allInteractiveUseKit &&
    !ctx.hasInteractiveButtonPseudo
  ) {
    warnings.push({
      rule: "L18",
      message:
        params.cssText.trim().length === 0
          ? "Halaman belum menyertakan blok <style> untuk state interaktif tombol (:hover / :active / :focus-visible)."
          : "CSS kustom belum mendefinisikan state interaktif (:hover / :active / :focus-visible) langsung pada selektor tombol atau kontrol aksi.",
      count: 1,
      hint: "Tambahkan aturan :hover, :active, dan :focus-visible pada tombol/kontrol aksi (mis. button:hover, .btn:hover) sesuai button_recipe gaya UI terpilih.",
    });
  }

  // L19: contrast
  if (ctx.lowContrastPairs > 0) {
    warnings.push({
      rule: "L19",
      message: `${ctx.lowContrastPairs} pasangan color/background memiliki kontras < 4.5:1.`,
      count: ctx.lowContrastPairs,
      hint: "Gunakan pasangan token var(--vk-color-text) di atas var(--vk-color-surface) atau var(--vk-color-primary-contrast) di atas var(--vk-color-primary).",
    });
  }

  // L20: objective UI style compliance
  const totalStyleViolations =
    ctx.inlineStyleViolations + ctx.cssStyleViolations;
  if (ctx.activeStyleDef && ctx.isZeroRadiusStyle && totalStyleViolations > 0) {
    warnings.push({
      rule: "L20",
      message: `Ditemukan ${totalStyleViolations} aturan border-radius > 0px yang bertentangan dengan gaya ${ctx.activeStyleDef.name}.`,
      count: totalStyleViolations,
      hint: ctx.activeStyleDef.antiPatterns.join(" "),
    });
  }

  // L30: Opaque viewport wrapper covering body background pattern
  if (!ctx.isCustomStyle && ctx.opaqueShellBackgroundCount > 0) {
    warnings.push({
      rule: "L30",
      message: `${ctx.opaqueShellBackgroundCount} aturan wrapper setinggi viewport (100vh/100dvh) memakai latar solid var(--vk-color-bg) yang dapat menutupi pola latar body.`,
      count: ctx.opaqueShellBackgroundCount,
      hint: "Gunakan background: transparent pada root wrapper halaman (.app-shell, .auth-wrap, .vk-screen) agar pola latar body tetap terlihat.",
    });
  }

  // L31: Project Master Components (shared_css) reuse across pages
  const BUILTIN_CLASS_PREFIX_RE = /^(?:vk|nb|cl|gl|mx|nm)-/;
  const sharedCustomClasses = extractCssClassNames(
    params.sharedCss ?? "",
  ).filter((c) => !BUILTIN_CLASS_PREFIX_RE.test(c));
  if (sharedCustomClasses.length >= 2) {
    const reusedCount = sharedCustomClasses.filter((c) =>
      ctx.usedHtmlClasses.has(c),
    ).length;
    if (reusedCount === 0) {
      const sampleClasses = sharedCustomClasses
        .slice(0, 8)
        .map((c) => `.${c}`)
        .join(", ");
      warnings.push({
        rule: "L31",
        message: `Halaman ini belum menggunakan kelas Master Component dari shared_css proyek (${sampleClasses}).`,
        count: 1,
        hint: "Gunakan kelas komponen bersama dari shared_css (mis. shell, header/sidebar, kartu, atau tombol proyek) agar seluruh layer identik seperti Master Components Figma.",
      });
    }
  }
}
