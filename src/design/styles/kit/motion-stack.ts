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

const INSTANT_SLUGS = new Set<DesignUiStyleSlug>([
  "brutalism",
  "terminal",
  "high-contrast",
  "flat-design",
]);

const CALM_EDITORIAL_SLUGS = new Set<DesignUiStyleSlug>([
  "minimalism",
  "swiss-typographic",
  "editorial-magazine",
  "monochromatic",
  "dark-mode",
  "flat-2-0",
  "fluent-design",
  "bento-grid",
]);

const TACTILE_ORGANIC_SLUGS = new Set<DesignUiStyleSlug>([
  "claymorphism",
  "material-you",
  "liquid-glass",
  "corporate-memphis",
  "organic-hand-drawn",
  "collage-scrapbook",
  "gamified-ui",
  "neumorphism",
  "skeuomorphism",
]);

const EXPRESSIVE_GRAPHIC_SLUGS = new Set<DesignUiStyleSlug>([
  "neubrutalism",
  "manga",
  "bauhaus",
  "maximalism",
  "isometric-3d",
  "retro-y2k",
]);

const FUTURISTIC_PIXEL_SLUGS = new Set<DesignUiStyleSlug>([
  "cyberpunk-scifi",
  "vaporwave-synthwave",
  "pixel-art-8bit",
]);

function resolveTier(slug: DesignUiStyleSlug): MotionStackTier {
  if (INSTANT_SLUGS.has(slug)) return "instant";
  if (CALM_EDITORIAL_SLUGS.has(slug)) return "calm-editorial";
  if (TACTILE_ORGANIC_SLUGS.has(slug)) return "tactile-organic";
  if (EXPRESSIVE_GRAPHIC_SLUGS.has(slug)) return "expressive-graphic";
  if (FUTURISTIC_PIXEL_SLUGS.has(slug)) return "futuristic-pixel";
  return "cinematic-narrative";
}

/**
 * Resolves the calibrated GSAP + ScrollTrigger, Motion (motion.dev), and Lenis
 * profile for any of the 37 UI/UX styles and effect levels.
 */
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
    case "instant": {
      if (resolvedSlug === "brutalism") {
        lenis = {
          enabled: !isCalm,
          lerp: 0.18,
          duration: 0.65,
          smoothWheel: true,
          reason:
            "Smooth scroll tegas dengan inersia singkat menjaga karakter brutalist tetap responsif.",
        };
        gsapWords = {
          enabled: true,
          y: isCalm ? 6 : 16,
          x: 0,
          duration: isCalm ? 0.22 : 0.32,
          stagger: 0.035,
          ease: "power4.out",
          start: "top 92%",
        };
        motionCard = {
          enabled: true,
          enterY: isCalm ? 6 : 16,
          enterScale: 1,
          duration: isCalm ? 0.22 : 0.3,
          hoverY: isCalm ? 0 : -3,
          hoverX: isCalm ? 0 : -3,
          hoverScale: 1,
        };
      } else if (resolvedSlug === "terminal") {
        lenis = {
          enabled: !isCalm,
          lerp: 0.2,
          duration: 0.55,
          smoothWheel: true,
          reason:
            "Scroll cepat dan ringkas ala konsol agar tetap nyaman tanpa terasa lambat.",
        };
        gsapWords = {
          enabled: true,
          y: 0,
          x: isCalm ? -4 : -12,
          duration: isCalm ? 0.18 : 0.26,
          stagger: 0.03,
          ease: "steps(3)",
          start: "top 92%",
        };
        motionCard = {
          enabled: true,
          enterY: isCalm ? 4 : 10,
          enterScale: 1,
          duration: isCalm ? 0.18 : 0.24,
          hoverY: 0,
          hoverX: isCalm ? 0 : 3,
          hoverScale: 1,
        };
      } else if (resolvedSlug === "flat-design") {
        lenis = {
          enabled: !isCalm,
          lerp: 0.17,
          duration: 0.7,
          smoothWheel: true,
          reason:
            "Smooth scroll bersih dan ringan selaras dengan permukaan datar tanpa bayangan.",
        };
        gsapWords = {
          enabled: true,
          y: isCalm ? 4 : 12,
          x: 0,
          duration: isCalm ? 0.2 : 0.3,
          stagger: 0.03,
          ease: "power2.out",
          start: "top 92%",
        };
        motionCard = {
          enabled: true,
          enterY: isCalm ? 4 : 12,
          enterScale: 1,
          duration: isCalm ? 0.2 : 0.28,
          hoverY: isCalm ? 0 : -2,
          hoverX: 0,
          hoverScale: 1,
        };
      } else {
        lenis = {
          enabled: !isCalm,
          lerp: 0.16,
          duration: 0.7,
          smoothWheel: true,
          reason:
            "Smooth scroll terkendali mendukung keterbacaan tinggi pada mode kontras maksimum.",
        };
        gsapWords = {
          enabled: true,
          y: isCalm ? 4 : 12,
          x: 0,
          duration: isCalm ? 0.2 : 0.3,
          stagger: 0.03,
          ease: "power2.out",
          start: "top 92%",
        };
        motionCard = {
          enabled: true,
          enterY: isCalm ? 4 : 12,
          enterScale: 1,
          duration: isCalm ? 0.2 : 0.28,
          hoverY: isCalm ? 0 : -2,
          hoverX: 0,
          hoverScale: 1,
        };
      }
      break;
    }

    case "calm-editorial":
      lenis = {
        enabled: !isCalm,
        lerp: 0.11,
        duration: 1.0,
        smoothWheel: true,
        reason:
          "Smooth scroll ringan dan terkendali menjaga keterbacaan tipografi.",
      };
      gsapWords = {
        enabled: true,
        y: isCalm ? 6 : 18,
        x: 0,
        duration: isCalm ? 0.28 : 0.52,
        stagger: 0.045,
        ease: "power2.out",
        start: "top 92%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 6 : 16,
        enterScale: isCalm ? 1 : 0.98,
        duration: isCalm ? 0.24 : 0.42,
        hoverY: isCalm ? 0 : -3,
        hoverX: 0,
        hoverScale: 1,
      };
      break;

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
        y: isCalm ? 8 : 22,
        x: 0,
        duration: isCalm ? 0.32 : 0.58,
        stagger: 0.05,
        ease: "back.out(1.15)",
        start: "top 92%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 8 : 20,
        enterScale: isCalm ? 0.99 : 0.96,
        duration: isCalm ? 0.28 : 0.48,
        hoverY: isCalm ? 0 : -4,
        hoverX: 0,
        hoverScale: isCalm ? 1 : 1.018,
      };
      break;

    case "expressive-graphic":
      lenis = {
        enabled: !isCalm,
        lerp: 0.13,
        duration: 0.9,
        smoothWheel: true,
        reason:
          "Smooth scroll responsif menjaga ritme grafis tetap tegas tanpa terasa lambat.",
      };
      gsapWords = {
        enabled: true,
        y: resolvedSlug === "manga" || resolvedSlug === "bauhaus" ? 0 : isCalm ? 8 : 20,
        x: resolvedSlug === "manga" || resolvedSlug === "bauhaus" ? -18 : 0,
        duration: isCalm ? 0.26 : 0.46,
        stagger: 0.04,
        ease: "power3.out",
        start: "top 92%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 8 : 16,
        enterScale: 0.97,
        duration: isCalm ? 0.26 : 0.4,
        hoverY: isCalm ? 0 : -3,
        hoverX: isCalm ? 0 : -3,
        hoverScale: 1,
      };
      break;

    case "futuristic-pixel": {
      const isPixel = resolvedSlug === "pixel-art-8bit";
      lenis = {
        enabled: !isCalm,
        lerp: isPixel ? 0.2 : 0.11,
        duration: isPixel ? 0.55 : 1.0,
        smoothWheel: true,
        reason: isPixel
          ? "Scroll cepat dan ringan selaras dengan ritme 8-bit bertangga."
          : "Smooth scroll terukur mendukung atmosfer futuristik tanpa mual gerak.",
      };
      gsapWords = {
        enabled: true,
        y: isPixel ? 14 : 0,
        x: isPixel ? 0 : -16,
        duration: isPixel ? 0.36 : 0.44,
        stagger: 0.04,
        ease: isPixel ? "steps(4)" : "power2.out",
        start: "top 92%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 6 : 14,
        enterScale: isPixel ? 1 : 0.97,
        duration: isCalm ? 0.24 : isPixel ? 0.32 : 0.38,
        hoverY: isCalm ? 0 : isPixel ? 0 : -3,
        hoverX: isCalm ? 0 : isPixel ? 4 : 0,
        hoverScale: isCalm || isPixel ? 1 : 1.015,
      };
      break;
    }

    case "cinematic-narrative":
      lenis = {
        enabled: !isCalm,
        lerp: isExpressive ? 0.07 : 0.08,
        duration: isExpressive ? 1.3 : 1.2,
        smoothWheel: true,
        reason:
          "Smooth scroll sinematik tersinkron ke ScrollTrigger mendukung alur narasi dan kedalaman.",
      };
      gsapWords = {
        enabled: true,
        y: resolvedSlug === "kinetic-typography" ? 0 : isCalm ? 8 : 24,
        x: resolvedSlug === "kinetic-typography" ? -22 : 0,
        duration: isCalm ? 0.32 : 0.62,
        stagger: 0.055,
        ease: "power3.out",
        start: "top 90%",
      };
      motionCard = {
        enabled: true,
        enterY: isCalm ? 8 : 22,
        enterScale: isCalm ? 0.99 : 0.96,
        duration: isCalm ? 0.28 : 0.5,
        hoverY: isCalm ? 0 : -4,
        hoverX: 0,
        hoverScale: isCalm ? 1 : 1.018,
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
      'Pada HTML pratinjau DesignKit (tanpa <script>), tandai judul dengan data-vk-reveal="words" dan gunakan .vk-card/.vk-stat agar runtime pratinjau menghidupkan GSAP, Motion, dan Lenis secara otomatis.',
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
