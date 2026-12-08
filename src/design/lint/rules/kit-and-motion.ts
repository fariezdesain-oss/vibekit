import type { LintAnalysisContext, LintBuckets } from "@/design/lint/context";
import {
  BANNED_BUZZWORDS,
  BANNED_COMPLIANCE_CLAIMS_RE,
  BANNED_CTAS,
  BANNED_EM_DASH,
  BANNED_EMOJI_RE,
  BANNED_MARKETING_METRIC_CLAIMS_RE,
  BANNED_TRUST_CLAIMS_RE,
} from "@/design/styles/kit/conformance";

export function applyKitAndMotionRules(
  ctx: LintAnalysisContext,
  buckets: LintBuckets,
): void {
  const { params } = ctx;
  const { errors, warnings } = buckets;

  // L22: Style Kit semantic class conformance
  if (!ctx.isCustomStyle && ctx.kitControlViolations > 0) {
    const activePrefixHint = ctx.activeStyleKit
      ? `(.${ctx.activeStyleKit.prefix}-* atau .vk-*)`
      : "(.vk-* atau prefiks kit .nb-*/.cl-*/.gl-*/.mx-*/.nm-*)";
    const totalKitStyledControls =
      ctx.kitStyledInteractiveCount +
      ctx.kitStyledFieldCount +
      ctx.kitStyledCardCount;
    const isSevereKitMiss =
      Boolean(ctx.activeStyleKit) &&
      ctx.kitControlViolations >= 2 &&
      totalKitStyledControls === 0;
    const targetBucket = isSevereKitMiss ? errors : warnings;
    targetBucket.push({
      rule: "L22",
      message: `${ctx.kitControlViolations} tombol, kontrol form, atau kartu belum memakai kelas Style Kit aktif ${activePrefixHint}.`,
      count: ctx.kitControlViolations,
      hint: `Gunakan kelas kit aktif ${activePrefixHint} agar hasil identik dengan sampel gaya.`,
    });
  }

  // L23: Motion discipline & reduced-motion
  const keyframesMissingReduced =
    ctx.cssKeyframesCount > 0 && !ctx.hasReducedMotionQuery ? 1 : 0;
  const totalMotionIssues = ctx.motionViolations + keyframesMissingReduced;
  if (totalMotionIssues > 0) {
    warnings.push({
      rule: "L23",
      message: `${totalMotionIssues} pelanggaran gerak (transition: all, durasi > 400ms, infinite di luar loading/dial 1, atau @keyframes tanpa prefers-reduced-motion).`,
      count: totalMotionIssues,
      hint: "Gunakan durasi 120-360ms pada properti spesifik dan sertakan @media (prefers-reduced-motion: reduce).",
    });
  }

  // L24: SVG icon dialect conformance (Preset Style Kits & Mode Bebas)
  const mixedIconDialects = ctx.seenIconModes.size > 1 ? 1 : 0;
  const totalIconIssues = ctx.svgDialectViolations + mixedIconDialects;
  if (totalIconIssues > 0) {
    warnings.push({
      rule: "L24",
      message: ctx.isCustomStyle
        ? `${totalIconIssues} ikon SVG pada Mode Bebas tidak seragam atau belum mengikuti standar Lucide (viewBox="0 0 24 24", stroke-width <= 2.5).`
        : `${totalIconIssues} ikon SVG tidak selaras dengan dialek "${ctx.activeStyleKit?.iconDialect ?? "aktif"}" atau mencampur beberapa dialek ikon.`,
      count: totalIconIssues,
      hint: ctx.isCustomStyle
        ? 'Gunakan ikon SVG inline bergaya Lucide secara konsisten (viewBox="0 0 24 24", fill="none", stroke="currentColor", stroke-width="2").'
        : "Ambil ikon langsung dari ui_style.kit.icon_library pada get_design_context.",
    });
  }

  // L25: Anti-slop copy & fabricated trust claims (em dash & fake trust claims -> errors; generic CTA/buzzwords -> warnings)
  let hardAntiSlopHits = 0;
  let softAntiSlopHits = 0;
  if (params.visibleText.includes(BANNED_EM_DASH)) {
    hardAntiSlopHits += 1;
  }
  if (
    BANNED_TRUST_CLAIMS_RE.test(params.visibleText) ||
    (params.surfaceMode !== "operate" &&
      BANNED_COMPLIANCE_CLAIMS_RE.test(params.visibleText))
  ) {
    hardAntiSlopHits += 1;
  }
  if (
    params.surfaceMode !== "operate" &&
    BANNED_MARKETING_METRIC_CLAIMS_RE.test(params.visibleText)
  ) {
    softAntiSlopHits += 1;
  }
  if (BANNED_EMOJI_RE.test(params.visibleText)) {
    softAntiSlopHits += 1;
  }
  for (const cta of BANNED_CTAS) {
    if (
      new RegExp(
        `\\b${cta.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(params.visibleText)
    ) {
      softAntiSlopHits += 1;
    }
  }
  for (const word of BANNED_BUZZWORDS) {
    if (
      new RegExp(
        `\\b${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
        "i",
      ).test(params.visibleText)
    ) {
      softAntiSlopHits += 1;
    }
  }
  if (hardAntiSlopHits > 0) {
    errors.push({
      rule: "L25",
      message: `${hardAntiSlopHits} pelanggaran anti-slop kritis pada copy (karakter em dash "—" atau klaim statistik/kepercayaan fiktif seperti SOC 2 / 99.9% uptime / 10K+ pengguna).`,
      count: hardAntiSlopHits,
      hint: "Hapus seluruh em dash (ganti dengan koma/titik/titik dua) dan hapus klaim statistik atau sertifikasi karangan tanpa data nyata PRD.",
    });
  }
  if (softAntiSlopHits > 0) {
    warnings.push({
      rule: "L25",
      message: `${softAntiSlopHits} pelanggaran gaya copy anti-slop (emoji dekoratif, CTA generik, atau buzzword AI).`,
      count: softAntiSlopHits,
      hint: "Ganti CTA generik ('Mulai Sekarang'/'Get Started') dan buzzword AI dengan bahasa Indonesia spesifik sesuai fitur produk.",
    });
  }

  // L26: Effect dose caps (backdrop-filter <= 2, accent glow <= 2)
  const totalBackdropCount =
    ctx.cssBackdropFilterCount + ctx.inlineBackdropFilterCount;
  const totalGlowCount = ctx.cssAccentGlowCount + ctx.inlineAccentGlowCount;
  if (totalBackdropCount > 2 || totalGlowCount > 2) {
    const excessCount =
      Math.max(0, totalBackdropCount - 2) + Math.max(0, totalGlowCount - 2);
    warnings.push({
      rule: "L26",
      message: `Batas dosis efek terlampaui (${totalBackdropCount} backdrop-filter, ${totalGlowCount} glow aksen >= 24px; maksimal masing-masing 2).`,
      count: excessCount,
      hint: "Batasi backdrop-filter dan glow aksen maksimal pada 2 permukaan utama.",
    });
  }

  // L29: Calm Pro effect budget & composited animation whitelist
  if (ctx.effectBudgetViolations > 0) {
    warnings.push({
      rule: "L29",
      message: `${ctx.effectBudgetViolations} pelanggaran anggaran efek (properti animasi pemicu reflow width/height/letter-spacing, overshoot > 1.15, atau hover transform tanpa @media (hover: hover)).`,
      count: ctx.effectBudgetViolations,
      hint: "Animasikan hanya transform/opacity/warna, gunakan overshoot <= 1.15, dan bungkus hover transform dalam @media (hover: hover) and (pointer: fine).",
    });
  }
}
