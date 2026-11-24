import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { DesignEffectLevel } from "@/lib/schemas/design";

export type MotionStackTier =
  | "instant"
  | "calm-editorial"
  | "tactile-organic"
  | "expressive-graphic"
  | "futuristic-pixel"
  | "cinematic-narrative";

export interface LenisStackConfig {
  enabled: boolean;
  lerp: number;
  duration: number;
  smoothWheel: boolean;
  reason: string;
}

export interface GsapWordsStackConfig {
  enabled: boolean;
  y: number;
  x: number;
  duration: number;
  stagger: number;
  ease: string;
  start: string;
}

export interface MotionCardStackConfig {
  enabled: boolean;
  enterY: number;
  enterScale: number;
  duration: number;
  hoverY: number;
  hoverX: number;
  hoverScale: number;
}

export interface MotionStackProfile {
  slug: DesignUiStyleSlug;
  tier: MotionStackTier;
  effectLevel: DesignEffectLevel;
  packages: readonly ["gsap", "motion", "lenis"];
  lenis: LenisStackConfig;
  gsapWords: GsapWordsStackConfig;
  motionCard: MotionCardStackConfig;
}

const TACTILE_ORGANIC_SLUGS = new Set<DesignUiStyleSlug>([
  "claymorphism",
  "liquid-glass",
  "neumorphism",
]);

const EXPRESSIVE_GRAPHIC_SLUGS = new Set<DesignUiStyleSlug>([
  "neo-brutalism",
  "maximalism",
]);

function resolveTier(slug: DesignUiStyleSlug): MotionStackTier {
  if (TACTILE_ORGANIC_SLUGS.has(slug)) return "tactile-organic";
  if (EXPRESSIVE_GRAPHIC_SLUGS.has(slug)) return "expressive-graphic";
  return "cinematic-narrative";
}

export function resolveMotionStackProfile(
  slug: string,
  effectLevel: DesignEffectLevel = "balanced",
): MotionStackProfile {
  const kit = resolveStyleKit(slug);
  const resolvedSlug = kit.slug;
  const tier = resolveTier(resolvedSlug);
  const isCalm = effectLevel === "calm";
  const isExpressive = effectLevel === "expressive";

  let lenis: LenisStackConfig;
  let gsapWords: GsapWordsStackConfig;
  let motionCard: MotionCardStackConfig;

  switch (tier) {
    case "tactile-organic":
      lenis = {
        enabled: !isCalm,
        lerp: 0.09,
        duration: 1.15,
        smoothWheel: true,
        reason:
          "Inersia scroll lembut selaras dengan material taktil dan bentuk membulat.",
      };
      gsapWords = {
        enabled: true,
        y: isCalm ? 8 : 20,
        x: 0,
        duration: isCalm ? 0.3 : 0.54,
        stagger: 0.045,
        ease: "back.out(1.15)",
        start: "top 92%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 8 : 18,
        enterScale: isCalm ? 0.99 : 0.96,
        duration: isCalm ? 0.28 : 0.45,
        hoverY: isCalm ? 0 : -4,
        hoverX: 0,
        hoverScale: isCalm ? 1 : 1.015,
      };
      break;

    case "expressive-graphic":
      lenis = {
        enabled: !isCalm,
        lerp: 0.13,
        duration: 0.85,
        smoothWheel: true,
        reason:
          "Smooth scroll responsif menjaga ritme grafis tegas tanpa terasa lambat.",
      };
      gsapWords = {
        enabled: true,
        y: isCalm ? 8 : 18,
        x: 0,
        duration: isCalm ? 0.24 : 0.42,
        stagger: 0.04,
        ease: "power3.out",
        start: "top 92%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 8 : 16,
        enterScale: 0.97,
        duration: isCalm ? 0.24 : 0.38,
        hoverY: isCalm ? 0 : -3,
        hoverX: isCalm ? 0 : -3,
        hoverScale: 1,
      };
      break;

    case "cinematic-narrative":
    default:
      lenis = {
        enabled: !isCalm,
        lerp: isExpressive ? 0.07 : 0.08,
        duration: isExpressive ? 1.3 : 1.15,
        smoothWheel: true,
        reason:
          "Smooth scroll halus mendukung lapisan kaca tembus pandang dan kedalaman visual.",
      };
      gsapWords = {
        enabled: true,
        y: isCalm ? 8 : 22,
        x: 0,
        duration: isCalm ? 0.3 : 0.56,
        stagger: 0.05,
        ease: "power3.out",
        start: "top 90%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 8 : 20,
        enterScale: isCalm ? 0.99 : 0.96,
        duration: isCalm ? 0.28 : 0.48,
        hoverY: isCalm ? 0 : -4,
        hoverX: 0,
        hoverScale: isCalm ? 1 : 1.015,
      };
      break;
  }

  return {
    slug: resolvedSlug,
    tier,
    effectLevel,
    packages: ["gsap", "motion", "lenis"] as const,
    lenis,
    gsapWords,
    motionCard,
  };
}

export function buildMotionStackContract(
  slug: string,
  effectLevel: DesignEffectLevel = "balanced",
): {
  packages: readonly ["gsap", "motion", "lenis"];
  tier: MotionStackTier;
  lenis: LenisStackConfig;
  gsap_scroll_words: GsapWordsStackConfig;
  motion_cards: MotionCardStackConfig;
  reduced_motion_rule: string;
  preview_attribute_hint: string;
} {
  const profile = resolveMotionStackProfile(slug, effectLevel);
  return {
    packages: profile.packages,
    tier: profile.tier,
    lenis: profile.lenis,
    gsap_scroll_words: profile.gsapWords,
    motion_cards: profile.motionCard,
    reduced_motion_rule:
      "Wajib memeriksa prefers-reduced-motion: reduce; saat aktif, matikan Lenis, tampilkan judul langsung tanpa split animasi, dan hentikan transform Motion.",
    preview_attribute_hint:
      'Pada HTML pratinjau DesignKit (tanpa <script>), tandai judul dengan data-vk-reveal="words" dan gunakan kelas kit agar runtime pratinjau menghidupkan GSAP, Motion, dan Lenis secara otomatis.',
  };
}

export function buildMotionStackMarkdownSection(
  slug: string,
  effectLevel: DesignEffectLevel = "balanced",
): string {
  const profile = resolveMotionStackProfile(slug, effectLevel);
  const lenisDesc = profile.lenis.enabled
    ? `Aktif (\`lerp: ${profile.lenis.lerp}\`, \`duration: ${profile.lenis.duration}s\`, sinkron ke \`gsap.ticker\` & \`ScrollTrigger.update\`). ${profile.lenis.reason}`
    : `Nonaktif (scroll native). ${profile.lenis.reason}`;

  return [
    "### Motion Stack Produksi (GSAP + ScrollTrigger, Motion, Lenis)",
    "",
    "- **Paket Produksi:** `gsap` (`gsap.com`), `motion` (`motion.dev`), `lenis` (`lenis.dev`).",
    `- **Tier Adaptasi Gaya:** \`${profile.tier}\` (level efek \`${profile.effectLevel}\`).`,
    `- **Lenis Smooth Scroll:** ${lenisDesc}`,
    `- **GSAP + ScrollTrigger (Judul Per Kata):** \`y: ${profile.gsapWords.y}px\`, \`x: ${profile.gsapWords.x}px\`, \`duration: ${profile.gsapWords.duration}s\`, \`stagger: ${profile.gsapWords.stagger}s\`, \`ease: "${profile.gsapWords.ease}"\`, trigger \`start: "${profile.gsapWords.start}"\` (pertahankan \`aria-label\` judul utuh).`,
    `- **Motion (Masuk & Hover Kartu):** \`inView\` (\`y: [${profile.motionCard.enterY}, 0]\`, \`scale: [${profile.motionCard.enterScale}, 1]\`, \`duration: ${profile.motionCard.duration}s\`) + \`hover\` (\`y: ${profile.motionCard.hoverY}px\`, \`x: ${profile.motionCard.hoverX}px\`, \`scale: ${profile.motionCard.hoverScale}\`).`,
    "- **Aturan Aksesibilitas:** Wajib hormati `prefers-reduced-motion: reduce` (matikan Lenis & animasi) dan gunakan `effectLevel: \"calm\"` untuk halaman CRUD/tabel padat.",
  ].join("\n");
}
