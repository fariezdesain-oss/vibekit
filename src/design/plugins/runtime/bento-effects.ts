export {};

declare global {
  interface Window {
    __vkPluginsBooted?: Record<string, boolean>;
  }
}

function bootBentoEffectsPlugin(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  window.__vkPluginsBooted = window.__vkPluginsBooted ?? {};
  if (window.__vkPluginsBooted["bento-effects"]) return;
  window.__vkPluginsBooted["bento-effects"] = true;

  const reduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
  if (marquees.length > 0 && !reduced) {
    for (const wrap of marquees) {
      const track = wrap.firstElementChild as HTMLElement | null;
      if (!track) continue;
      wrap.style.overflow = "hidden";
      let offset = 0;
      let paused = false;
      wrap.addEventListener("mouseenter", () => {
        paused = true;
      });
      wrap.addEventListener("mouseleave", () => {
        paused = false;
      });
      wrap.addEventListener("focusin", () => {
        paused = true;
      });
      wrap.addEventListener("focusout", () => {
        paused = false;
      });

      const step = () => {
        if (!paused) {
          offset += 0.5;
          const limit = Math.max(1, track.scrollWidth / 2);
          if (offset >= limit) offset = 0;
          track.style.transform = `translate3d(-${offset}px, 0, 0)`;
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
