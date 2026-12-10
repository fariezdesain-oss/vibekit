import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { animate, hover, inView } from "motion";
import { splitElementIntoWords } from "./words";

interface RuntimeMotionProfile {
  lenis?: {
    enabled?: boolean;
    lerp?: number;
    duration?: number;
    smoothWheel?: boolean;
  };
  gsapWords?: {
    enabled?: boolean;
    y?: number;
    x?: number;
    duration?: number;
    stagger?: number;
    ease?: string;
    start?: string;
  };
  motionCard?: {
    enabled?: boolean;
    enterY?: number;
    enterScale?: number;
    duration?: number;
    hoverY?: number;
    hoverX?: number;
    hoverScale?: number;
  };
}

declare global {
  interface Window {
    __vkLenis?: Lenis;
    __vkMotionBooted?: boolean;
    __vkGsap?: {
      gsap: typeof gsap;
      ScrollTrigger: typeof ScrollTrigger;
    };
  }
}

const HEADING_REVEAL_SELECTOR =
  '.vk-showcase-h1, .vk-showcase-h2, [data-vk-reveal="words"], main h1, main h2';
const TEXT_REVEAL_SELECTOR =
  '[data-vk-reveal="text"], main header p, main section > p, main > p';
const CARD_REVEAL_SELECTOR =
  '.vk-card, .vk-stat, [data-vk-reveal="card"], .card, [data-vk-card="true"], .nb-card, .nb-stat, .cl-card, .cl-stat, .gl-card, .gl-stat, .mx-card, .mx-stat, .nm-card, .nm-stat';
const BUTTON_REVEAL_SELECTOR =
  'main button:not(:disabled), main .vk-btn:not(:disabled), main .nb-btn:not(:disabled), main .cl-btn:not(:disabled), main .gl-btn:not(:disabled), main .mx-btn:not(:disabled), main .nm-btn:not(:disabled), main a[data-link], main a[data-vk-target], [data-vk-reveal="button"]';

function isInsideExcludedContainer(el: HTMLElement): boolean {
  return (
    el.closest('.vk-modal, .vk-sheet, .vk-confirm, [data-vk-reveal="none"], [hidden]') !==
    null
  );
}

function animateEntrance(
  elements: HTMLElement[],
  params: { enterY: number; enterScale: number; duration: number; amount: number },
): void {
  elements.forEach((el, idx) => {
    const delay = Math.min(idx * 0.035, 0.21);
    inView(
      el,
      (element) => {
        animate(
          element,
          {
            opacity: [0, 1],
            y: [params.enterY, 0],
            scale: [params.enterScale, 1],
          },
          { duration: params.duration, delay },
        );
      },
      { amount: params.amount },
    );
  });
}

function bootVkMotionRuntime(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__vkMotionBooted) return;
  window.__vkMotionBooted = true;

  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reducedMotion) return;

  const rawProfile = document.body?.getAttribute("data-vk-motion-profile");
  if (!rawProfile) return;

  let profile: RuntimeMotionProfile;
  try {
    profile = JSON.parse(rawProfile) as RuntimeMotionProfile;
  } catch {
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  window.__vkGsap = { gsap, ScrollTrigger };
  document.body.dataset.vkMotionActive = "true";
  const isCanvasFrame =
    document.body?.getAttribute("data-vk-canvas-frame") === "true";

  // 1. Lenis smooth scroll synchronized with GSAP ticker + ScrollTrigger (skipped on canvas thumbnails)
  if (profile.lenis?.enabled && !isCanvasFrame) {
    try {
      const lenis = new Lenis({
        lerp: typeof profile.lenis.lerp === "number" ? profile.lenis.lerp : 0.1,
        duration:
          typeof profile.lenis.duration === "number"
            ? profile.lenis.duration
            : 1.1,
        smoothWheel: profile.lenis.smoothWheel !== false,
      });

      lenis.on("scroll", () => {
        ScrollTrigger.update();
      });

      gsap.ticker.add((time: number) => {
        lenis.raf(time * 1000);
      });
      gsap.ticker.lagSmoothing(0);
      window.__vkLenis = lenis;
    } catch {
      // Fallback gracefully to native scroll
    }
  }

  // 2. GSAP + ScrollTrigger word-by-word heading reveal + gentle text content entrance
  const animatedHeadings = new Set<HTMLElement>();
  if (profile.gsapWords?.enabled !== false) {
    const headings = Array.from(
      document.querySelectorAll<HTMLElement>(HEADING_REVEAL_SELECTOR),
    );
    const y = profile.gsapWords?.y ?? 18;
    const x = profile.gsapWords?.x ?? 0;
    const duration = profile.gsapWords?.duration ?? 0.52;
    const stagger = profile.gsapWords?.stagger ?? 0.045;
    const ease = profile.gsapWords?.ease ?? "power2.out";
    const start = profile.gsapWords?.start ?? "top 92%";

    for (const heading of headings) {
      if (isInsideExcludedContainer(heading)) continue;
      const isExplicitHeading =
        heading.matches('.vk-showcase-h1, .vk-showcase-h2, [data-vk-reveal="words"]');
      const wordCount = (heading.textContent ?? "").trim().split(/\s+/).filter(Boolean).length;
      if (!isExplicitHeading && wordCount > 22) continue;

      const words = splitElementIntoWords(heading);
      if (words.length === 0) continue;
      animatedHeadings.add(heading);

      const rect = heading.getBoundingClientRect();
      const aboveFold = rect.top < window.innerHeight * 0.92;

      if (aboveFold) {
        gsap.from(words, {
          opacity: 0,
          y,
          x,
          duration,
          stagger,
          ease,
          delay: 0.08,
          clearProps: "transform,opacity,willChange",
        });
      } else {
        gsap.from(words, {
          opacity: 0,
          y,
          x,
          duration,
          stagger,
          ease,
          clearProps: "transform,opacity,willChange",
          scrollTrigger: {
            trigger: heading,
            start,
            once: true,
          },
        });
      }
    }

    const textBlocks = Array.from(
      document.querySelectorAll<HTMLElement>(TEXT_REVEAL_SELECTOR),
    )
      .filter((el) => {
        if (isInsideExcludedContainer(el)) return false;
        for (const h of animatedHeadings) {
          if (h.contains(el)) return false;
        }
        return (el.textContent ?? "").trim().length > 0;
      })
      .slice(0, 16);

    if (textBlocks.length > 0) {
      animateEntrance(textBlocks, {
        enterY: Math.min(Math.abs(y), 10),
        enterScale: 1,
        duration: Math.min(duration, 0.36),
        amount: 0.08,
      });
    }

    window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
  }

  // 3. Motion (motion.dev) card entrance (inView + hover) & prominent CTA button entrance
  if (profile.motionCard?.enabled !== false) {
    const rawCards = Array.from(
      document.querySelectorAll<HTMLElement>(CARD_REVEAL_SELECTOR),
    ).filter((card) => !isInsideExcludedContainer(card));
    const cardSet = new Set(rawCards);
    const cards = rawCards.filter((card) => {
      let parent = card.parentElement;
      while (parent) {
        if (cardSet.has(parent)) return false;
        parent = parent.parentElement;
      }
      return true;
    });

    const enterY = profile.motionCard?.enterY ?? 16;
    const enterScale = profile.motionCard?.enterScale ?? 0.98;
    const duration = profile.motionCard?.duration ?? 0.44;
    const hoverY = profile.motionCard?.hoverY ?? 0;
    const hoverX = profile.motionCard?.hoverX ?? 0;
    const hoverScale = profile.motionCard?.hoverScale ?? 1;
    const canHover =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    if (enterY !== 0 || enterScale !== 1) {
      animateEntrance(cards, {
        enterY,
        enterScale,
        duration,
        amount: 0.12,
      });
    }

    if (canHover && (hoverY !== 0 || hoverX !== 0 || hoverScale !== 1)) {
      for (const card of cards) {
        hover(card, (element) => {
          animate(
            element,
            {
              y: hoverY,
              x: hoverX,
              scale: hoverScale,
            },
            { duration: Math.min(duration * 0.6, 0.24) },
          );
          return () => {
            animate(
              element,
              { y: 0, x: 0, scale: 1 },
              { duration: Math.min(duration * 0.6, 0.24) },
            );
          };
        });
      }
    }

    const ctaButtons = Array.from(
      document.querySelectorAll<HTMLElement>(BUTTON_REVEAL_SELECTOR),
    )
      .filter((btn) => {
        if (isInsideExcludedContainer(btn)) return false;
        const isExplicitBtn = btn.getAttribute("data-vk-reveal") === "button";
        if (!isExplicitBtn && btn.closest("nav, table, thead, tbody") !== null) {
          return false;
        }
        return true;
      })
      .slice(0, 12);

    if (ctaButtons.length > 0) {
      animateEntrance(ctaButtons, {
        enterY: Math.min(Math.abs(enterY), 8),
        enterScale: 0.98,
        duration: 0.26,
        amount: 0.05,
      });
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootVkMotionRuntime, {
    once: true,
  });
} else {
  bootVkMotionRuntime();
}
