import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

declare global {
  interface Window {
    __vkPluginsBooted?: Record<string, boolean>;
    __vkGsap?: {
      gsap: typeof gsap;
      ScrollTrigger: typeof ScrollTrigger;
    };
  }
}

function bootScrollytellingPlugin(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  window.__vkPluginsBooted = window.__vkPluginsBooted ?? {};
  if (window.__vkPluginsBooted.scrollytelling) return;
  window.__vkPluginsBooted.scrollytelling = true;

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isCanvasFrame =
    document.body?.getAttribute("data-vk-canvas-frame") === "true";

  // Counters show final value immediately when reduced motion or thumbnail canvas
  const counters = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-counter]"),
  );
  if (reduced || isCanvasFrame) {
    for (const el of counters) {
      const target = el.getAttribute("data-target");
      if (target) el.textContent = target;
    }
    return;
  }

  const sharedGsap = window.__vkGsap;
  const activeGsap = sharedGsap?.gsap ?? gsap;
  const activeScrollTrigger = sharedGsap?.ScrollTrigger ?? ScrollTrigger;
  if (!sharedGsap) {
    activeGsap.registerPlugin(activeScrollTrigger);
  }

  const pins = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-pin]"),
  );
  for (const el of pins) {
    activeScrollTrigger.create({
      trigger: el,
      start: el.getAttribute("data-start") || "top top",
      end: el.getAttribute("data-end") || "+=320",
      pin: true,
      pinSpacing: true,
    });
  }

  const scrubs = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-scrub]"),
  );
  for (const el of scrubs) {
    el.style.setProperty("--vk-progress", "0");
    activeScrollTrigger.create({
      trigger: el,
      start: "top bottom",
      end: "bottom top",
      scrub: true,
      onUpdate: (self) => {
        el.style.setProperty("--vk-progress", self.progress.toFixed(4));
      },
    });
  }

  const parallaxes = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-parallax]"),
  );
  for (const el of parallaxes) {
    const speedRaw = Number.parseFloat(el.getAttribute("data-speed") || "0.2");
    const speed = Number.isFinite(speedRaw)
      ? Math.max(-0.6, Math.min(0.6, speedRaw))
      : 0.2;
    activeGsap.to(el, {
      y: () => Math.round(speed * 120),
      ease: "none",
      scrollTrigger: {
        trigger: el,
        start: "top bottom",
        end: "bottom top",
        scrub: true,
      },
    });
  }

  for (const el of counters) {
    const rawTarget = (el.getAttribute("data-target") || el.textContent || "").trim();
    const numericMatch = /(-?\d+(?:\.\d+)?)/.exec(rawTarget);
    if (!numericMatch) continue;
    const endVal = Number.parseFloat(numericMatch[1]!);
    const prefix = rawTarget.slice(0, numericMatch.index);
    const suffix = rawTarget.slice(numericMatch.index + numericMatch[1]!.length);
    const state = { val: 0 };

    activeGsap.to(state, {
      val: endVal,
      duration: 1.1,
      ease: "power2.out",
      scrollTrigger: {
        trigger: el,
        start: "top 90%",
        once: true,
      },
      onUpdate: () => {
        const display = Number.isInteger(endVal)
          ? Math.round(state.val).toString()
          : state.val.toFixed(1);
        el.textContent = `${prefix}${display}${suffix}`;
      },
    });
  }

  window.requestAnimationFrame(() => activeScrollTrigger.refresh());
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootScrollytellingPlugin, {
    once: true,
  });
} else {
  bootScrollytellingPlugin();
}
