import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { animate, hover, inView } from "motion";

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
  }
}

function splitElementIntoWords(el: HTMLElement): HTMLElement[] {
  if (el.dataset.vkWordsSplit === "true") {
    return Array.from(el.querySelectorAll<HTMLElement>(".vk-word"));
  }
  const originalText = (el.textContent ?? "").trim();
  if (!originalText) return [];
  if (!el.getAttribute("aria-label")) {
    el.setAttribute("aria-label", originalText);
  }
  const tokens = originalText.split(/(\s+)/);
  el.textContent = "";
  const wordNodes: HTMLElement[] = [];

  for (const token of tokens) {
    if (!token) continue;
    if (/^\s+$/.test(token)) {
      el.appendChild(document.createTextNode(token));
      continue;
    }
    const span = document.createElement("span");
    span.className = "vk-word";
    span.setAttribute("aria-hidden", "true");
    span.style.display = "inline-block";
    span.style.willChange = "transform, opacity";
    span.textContent = token;
    el.appendChild(span);
    wordNodes.push(span);
  }

  el.dataset.vkWordsSplit = "true";
  return wordNodes;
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
  document.body.dataset.vkMotionActive = "true";

  // 1. Lenis smooth scroll synchronized with GSAP ticker + ScrollTrigger
  if (profile.lenis?.enabled) {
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

  // 2. GSAP + ScrollTrigger word-by-word heading reveal
  if (profile.gsapWords?.enabled !== false) {
    const headings = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.vk-showcase-h1, .vk-showcase-h2, [data-vk-reveal="words"]',
      ),
    );
    const y = profile.gsapWords?.y ?? 18;
    const x = profile.gsapWords?.x ?? 0;
    const duration = profile.gsapWords?.duration ?? 0.52;
    const stagger = profile.gsapWords?.stagger ?? 0.045;
    const ease = profile.gsapWords?.ease ?? "power2.out";
    const start = profile.gsapWords?.start ?? "top 92%";

    for (const heading of headings) {
      const words = splitElementIntoWords(heading);
      if (words.length === 0) continue;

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
          delay: 0.14,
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

    window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
  }

  // 3. Motion (motion.dev) card entrance (inView) and pointer hover
  if (profile.motionCard?.enabled !== false) {
    const cards = Array.from(
      document.querySelectorAll<HTMLElement>(
        '.vk-card, .vk-stat, [data-vk-reveal="card"]',
      ),
    );
    const enterY = profile.motionCard?.enterY ?? 16;
    const enterScale = profile.motionCard?.enterScale ?? 0.98;
    const duration = profile.motionCard?.duration ?? 0.44;
    const hoverY = profile.motionCard?.hoverY ?? 0;
    const hoverX = profile.motionCard?.hoverX ?? 0;
    const hoverScale = profile.motionCard?.hoverScale ?? 1;
    const canHover =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    for (const card of cards) {
      if (enterY !== 0 || enterScale !== 1) {
        inView(
          card,
          (element) => {
            animate(
              element,
              {
                opacity: [0, 1],
                y: [enterY, 0],
                scale: [enterScale, 1],
              },
              { duration },
            );
          },
          { amount: 0.12 },
        );
      }

      if (canHover && (hoverY !== 0 || hoverX !== 0 || hoverScale !== 1)) {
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
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootVkMotionRuntime, {
    once: true,
  });
} else {
  bootVkMotionRuntime();
}
