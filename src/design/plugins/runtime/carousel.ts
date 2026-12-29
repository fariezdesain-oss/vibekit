import EmblaCarousel from "embla-carousel";

declare global {
  interface Window {
    __vkPluginsBooted?: Record<string, boolean>;
  }
}

function isReducedMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function bootCarouselPlugin(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const registry =
    window.__vkPluginsBooted &&
    typeof window.__vkPluginsBooted === "object" &&
    !(window.__vkPluginsBooted instanceof Node)
      ? window.__vkPluginsBooted
      : {};
  window.__vkPluginsBooted = registry;
  if (registry.carousel === true) return;
  registry.carousel = true;

  const isCanvasFrame =
    document.body?.getAttribute("data-vk-canvas-frame") === "true";
  const reduced = isReducedMotion();
  const roots = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-carousel]"),
  );

  for (const root of roots) {
    try {
      const viewport =
        root.querySelector<HTMLElement>("[data-vk-carousel-viewport]") ?? root;
      if (!viewport || !viewport.firstElementChild) continue;
      viewport.style.overflow = "hidden";

      const loop = root.getAttribute("data-loop") === "true";
      const embla = EmblaCarousel(viewport, {
        loop,
        align: "start",
        duration: reduced ? 0 : 25,
      });

    const prevBtn = root.querySelector<HTMLElement>("[data-vk-carousel-prev]");
    const nextBtn = root.querySelector<HTMLElement>("[data-vk-carousel-next]");
    const dotsWrap = root.querySelector<HTMLElement>("[data-vk-carousel-dots]");

    const syncButtons = () => {
      if (prevBtn instanceof HTMLButtonElement) {
        prevBtn.disabled = !loop && !embla.canScrollPrev();
      }
      if (nextBtn instanceof HTMLButtonElement) {
        nextBtn.disabled = !loop && !embla.canScrollNext();
      }
    };

    prevBtn?.addEventListener("click", () => embla.scrollPrev());
    nextBtn?.addEventListener("click", () => embla.scrollNext());

    const dotButtons: HTMLButtonElement[] = [];
    const rebuildDots = () => {
      if (!dotsWrap) return;
      const snaps = embla.scrollSnapList();
      dotsWrap.textContent = "";
      dotButtons.length = 0;
      snaps.forEach((_, idx) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", `Ke slide ${idx + 1}`);
        dot.style.cssText =
          "width:10px;height:10px;border-radius:999px;border:1px solid currentColor;padding:0;cursor:pointer;background:transparent;opacity:0.45;";
        dot.addEventListener("click", () => embla.scrollTo(idx));
        dotsWrap.appendChild(dot);
        dotButtons.push(dot);
      });
    };
    rebuildDots();

    const syncDots = () => {
      const selected = embla.selectedScrollSnap();
      dotButtons.forEach((dot, idx) => {
        const active = idx === selected;
        dot.setAttribute("aria-current", active ? "true" : "false");
        dot.style.opacity = active ? "1" : "0.4";
        dot.style.background = active ? "currentColor" : "transparent";
      });
    };

    embla.on("select", () => {
      syncButtons();
      syncDots();
    });
    embla.on("reInit", () => {
      rebuildDots();
      syncButtons();
      syncDots();
    });
    syncButtons();
    syncDots();

    const autoplayRaw = root.getAttribute("data-autoplay");
    const autoplayMs = autoplayRaw ? Number.parseInt(autoplayRaw, 10) : 0;
    if (
      !reduced &&
      !isCanvasFrame &&
      Number.isFinite(autoplayMs) &&
      autoplayMs >= 2000
    ) {
      let userPaused = false;
      let hoverPaused = false;
      const pauseBtn = document.createElement("button");
      pauseBtn.type = "button";
      pauseBtn.textContent = "Jeda";
      pauseBtn.setAttribute("data-vk-carousel-pause", "true");
      pauseBtn.setAttribute("aria-label", "Jeda putar otomatis carousel");
      pauseBtn.style.cssText =
        "margin-top:8px;padding:4px 10px;font-size:12px;border-radius:6px;border:1px solid var(--vk-color-border, #cbd5e1);background:var(--vk-color-surface, #fff);color:var(--vk-color-text, #0f172a);cursor:pointer;";
      pauseBtn.addEventListener("click", () => {
        userPaused = !userPaused;
        pauseBtn.textContent = userPaused ? "Putar" : "Jeda";
        pauseBtn.setAttribute(
          "aria-label",
          userPaused ? "Lanjutkan carousel" : "Jeda putar otomatis carousel",
        );
      });
      root.appendChild(pauseBtn);
      root.addEventListener("mouseenter", () => {
        hoverPaused = true;
      });
      root.addEventListener("mouseleave", () => {
        hoverPaused = false;
      });

      window.setInterval(() => {
        if (!(userPaused || hoverPaused) && !document.hidden) {
          if (embla.canScrollNext()) embla.scrollNext();
          else if (loop) embla.scrollTo(0);
        }
      }, autoplayMs);
    }
    } catch {
      // Skip malformed carousel widget without blocking sibling widgets.
      continue;
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootCarouselPlugin, {
    once: true,
  });
} else {
  bootCarouselPlugin();
}
