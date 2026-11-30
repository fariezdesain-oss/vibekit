import type { LintAnalysisContext, LintBuckets } from "@/design/lint/context";

export function applyCraftAndAntislopRules(
  ctx: LintAnalysisContext,
  buckets: LintBuckets,
): void {
  const { warnings } = buckets;

  // L33: Nested Cards (Impeccable — cards inside cards flatten hierarchy)
  if (ctx.nestedCardCount > 0) {
    warnings.push({
      rule: "L33",
      message: `${ctx.nestedCardCount} kartu bersarang ditemukan (kartu di dalam kartu).`,
      count: ctx.nestedCardCount,
      hint: "Hindari meletakkan kartu di dalam kartu; gunakan garis pemisah tipis, spasi struktural, atau satu permukaan datar agar hierarki bersih.",
    });
  }

  // L34: Decorative Left Stripe (Anti-Slop)
  if (ctx.decorativeLeftStripeCount > 0) {
    warnings.push({
      rule: "L34",
      message: `${ctx.decorativeLeftStripeCount} garis warna vertikal dekoratif pada tepi kiri kartu/kontainer.`,
      count: ctx.decorativeLeftStripeCount,
      hint: "Hapus border kiri warna dekoratif kecuali menandai status nyata (alert/warning/callout).",
    });
  }

  // L35: Redundant Eyebrow Pill above H1 & Decorative Pulsing Dot (Anti-Slop UI)
  const decorCount = ctx.eyebrowPillAboveH1Count + ctx.decorativePulseDotCount;
  if (decorCount > 0) {
    warnings.push({
      rule: "L35",
      message: `${decorCount} ornamen AI terdeteksi (badge pil di atas H1 atau titik berdenyut dekoratif tanpa status live nyata).`,
      count: decorCount,
      hint: "Hapus pil eyebrow redundan di atas <h1> serta hentikan dot berdenyut bila bukan indikator live/recording nyata.",
    });
  }

  // L36: Filler Data & Fictional Identities (Anti-Slop R-23/R-38 + Impeccable)
  if (ctx.fillerDataHits > 0) {
    warnings.push({
      rule: "L36",
      message: `${ctx.fillerDataHits} data fiktif klise terdeteksi (misalnya John Doe, Sarah Chen, Acme Corp, johndoe@example.com).`,
      count: ctx.fillerDataHits,
      hint: "Ganti data klise dengan contoh domain lokal nyata atau label jujur seperti [DATA NYATA] (gunakan placeholder form yang jujur).",
    });
  }

  // L37: Unsized Media causing layout shift (Anti-Slop R-40)
  if (ctx.unsizedMediaCount > 0) {
    warnings.push({
      rule: "L37",
      message: `${ctx.unsizedMediaCount} elemen <img> tidak memiliki atribut width/height maupun aspect-ratio.`,
      count: ctx.unsizedMediaCount,
      hint: "Sertakan atribut width & height atau CSS aspect-ratio pada setiap <img> untuk mencegah pergeseran tata letak (CLS).",
    });
  }

  // L38: Mode Bebas default AI blue-purple gradients & excessive uniform pills (Anti-Slop R-01/R-11)
  if (
    ctx.isCustomStyle &&
    (ctx.defaultAiGradientCount > 0 || ctx.excessiveUniformPillCount > 0)
  ) {
    warnings.push({
      rule: "L38",
      message: `Mode Bebas memakai pola default AI (${ctx.defaultAiGradientCount} gradien biru-ungu/ungu-pink di luar palet proyek, ${ctx.excessiveUniformPillCount} kontainer/kartu dipaksa pill penuh).`,
      count: ctx.defaultAiGradientCount + ctx.excessiveUniformPillCount,
      hint: "Gunakan palet netral bernuansa + satu aksen terarah dari custom_palette (hindari gradien biru-ungu default) dan bedakan radius antara tombol pill, kartu, dan input.",
    });
  }
}
