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
  const registry =
    window.__vkPluginsBooted &&
    typeof window.__vkPluginsBooted === "object" &&
    !(window.__vkPluginsBooted instanceof Node)
      ? window.__vkPluginsBooted
      : {};
  window.__vkPluginsBooted = registry;
  if (registry.scrollytelling === true) return;
  registry.scrollytelling = true;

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
  const hasValidSharedGsap =
    Boolean(sharedGsap) &&
    typeof sharedGsap?.gsap?.to === "function" &&
    typeof sharedGsap?.ScrollTrigger?.create === "function";
  const activeGsap = hasValidSharedGsap ? sharedGsap!.gsap : gsap;
  const activeScrollTrigger = hasValidSharedGsap
    ? sharedGsap!.ScrollTrigger
    : ScrollTrigger;
  if (!hasValidSharedGsap) {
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
    const numericMatch = /(-?\d[\d.,]*)/.exec(rawTarget);
    if (!numericMatch) continue;
    const rawNum = numericMatch[1]!;
    const lastDot = rawNum.lastIndexOf(".");
    const lastComma = rawNum.lastIndexOf(",");
    let thousandSep = "";
    let decimalSep = "";
    let decimalDigits = 0;
    let normalized = rawNum;

    if (lastDot !== -1 && lastComma !== -1) {
      if (lastComma > lastDot) {
        thousandSep = ".";
        decimalSep = ",";
      } else {
        thousandSep = ",";
        decimalSep = ".";
      }
      const parts = rawNum.split(decimalSep);
      decimalDigits = parts[1]?.length ?? 0;
      normalized = `${parts[0]!.replaceAll(thousandSep, "")}.${parts[1] ?? ""}`;
    } else if (lastDot !== -1 || lastComma !== -1) {
      const sep = lastDot !== -1 ? "." : ",";
      const parts = rawNum.split(sep);
      const looksLikeThousands =
        parts.length > 2 ||
        (parts.length === 2 && parts[1]!.length === 3 && parts[0]!.replace(/^-/, "").length <= 3);
      if (looksLikeThousands) {
        thousandSep = sep;
        normalized = rawNum.replaceAll(sep, "");
      } else {
        decimalSep = sep;
        decimalDigits = parts[1]?.length ?? 0;
        normalized = `${parts[0]!}.${parts[1] ?? ""}`;
      }
    }

    const endVal = Number.parseFloat(normalized);
    if (!Number.isFinite(endVal)) continue;
    const prefix = rawTarget.slice(0, numericMatch.index);
    const suffix = rawTarget.slice(numericMatch.index + rawNum.length);
    const state = { val: 0 };

    const formatCounterVal = (val: number) => {
      const fixed =
        decimalDigits > 0 ? val.toFixed(decimalDigits) : Math.round(val).toString();
      const [intPart, fracPart] = fixed.split(".");
      const formattedInt = thousandSep
        ? intPart!.replace(/\B(?=(\d{3})+(?!\d))/g, thousandSep)
        : intPart!;
      return fracPart !== undefined
        ? `${formattedInt}${decimalSep || "."}${fracPart}`
        : formattedInt;
    };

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
        el.textContent = `${prefix}${formatCounterVal(state.val)}${suffix}`;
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
