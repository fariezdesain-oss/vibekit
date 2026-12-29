export {};

declare global {
  interface Window {
    __vkPluginsBooted?: Record<string, boolean>;
  }
}

function bootBentoEffectsPlugin(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const registry =
    window.__vkPluginsBooted &&
    typeof window.__vkPluginsBooted === "object" &&
    !(window.__vkPluginsBooted instanceof Node)
      ? window.__vkPluginsBooted
      : {};
  window.__vkPluginsBooted = registry;
  if (registry["bento-effects"] === true) return;
  registry["bento-effects"] = true;

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isCanvasFrame =
    document.body?.getAttribute("data-vk-canvas-frame") === "true";
  const finePointer =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  if (finePointer && !reduced) {
    const spots = Array.from(
      document.querySelectorAll<HTMLElement>("[data-vk-spotlight]"),
    );
    for (const card of spots) {
      card.addEventListener("pointermove", (ev) => {
        const rect = card.getBoundingClientRect();
        const x = Math.round(ev.clientX - rect.left);
        const y = Math.round(ev.clientY - rect.top);
        card.style.setProperty("--vk-spot-x", `${x}px`);
        card.style.setProperty("--vk-spot-y", `${y}px`);
      });
    }
  }

  const marquees = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-marquee]"),
  );
  if (marquees.length > 0 && !reduced && !isCanvasFrame) {
    for (const wrap of marquees) {
      const track = wrap.firstElementChild as HTMLElement | null;
      if (!track) continue;
      wrap.style.overflow = "hidden";
      let offset = 0;
      let hoverPaused = false;
      let focusPaused = false;
      let halfWidth = Math.max(1, track.scrollWidth / 2);
      if (typeof ResizeObserver !== "undefined") {
        const ro = new ResizeObserver(() => {
          halfWidth = Math.max(1, track.scrollWidth / 2);
        });
        ro.observe(track);
      }

      wrap.addEventListener("mouseenter", () => {
        hoverPaused = true;
      });
      wrap.addEventListener("mouseleave", () => {
        hoverPaused = false;
      });
      wrap.addEventListener("focusin", () => {
        focusPaused = true;
      });
      wrap.addEventListener("focusout", () => {
        focusPaused = false;
      });

      let lastTime = performance.now();
      const step = (now: number) => {
        if (!track.isConnected) return;
        const deltaMs = Math.min(64, Math.max(0, now - lastTime));
        lastTime = now;
        if (!(hoverPaused || focusPaused) && !document.hidden) {
          offset += (deltaMs / 1000) * 30;
          if (offset >= halfWidth) offset %= halfWidth;
          track.style.transform = `translate3d(-${offset.toFixed(2)}px, 0, 0)`;
        }
        window.requestAnimationFrame(step);
      };
      window.requestAnimationFrame(step);
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootBentoEffectsPlugin, {
    once: true,
  });
} else {
  bootBentoEffectsPlugin();
}
