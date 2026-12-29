export {};

declare global {
  interface Window {
    __vkPluginsBooted?: Record<string, boolean>;
  }
}

function bootPortfolioFilters(): void {
  const groups = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-filter-group]"),
  );
  for (const group of groups) {
    const triggers = Array.from(
      group.querySelectorAll<HTMLElement>("[data-vk-filter-trigger]"),
    );
    const items = Array.from(
      group.querySelectorAll<HTMLElement>("[data-vk-filter-item]"),
    );
    if (triggers.length === 0 || items.length === 0) continue;

    const applyFilter = (category: string) => {
      for (const trig of triggers) {
        const val = trig.getAttribute("data-vk-filter-trigger") ?? "all";
        trig.setAttribute("aria-pressed", val === category ? "true" : "false");
      }
      for (const item of items) {
        const rawCats = item.getAttribute("data-vk-filter-item") ?? "";
        const cats = rawCats
          .split(/[,\s]+/)
          .map((c) => c.trim())
          .filter(Boolean);
        const visible = category === "all" || cats.includes(category);
        item.hidden = !visible;
        item.style.display = visible ? "" : "none";
      }
    };

    for (const trig of triggers) {
      trig.style.cursor = "pointer";
      trig.addEventListener("click", () => {
        applyFilter(trig.getAttribute("data-vk-filter-trigger") ?? "all");
      });
    }
  }
}

function bootPortfolioLightbox(): void {
  const triggers = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-lightbox-trigger]"),
  );
  if (triggers.length === 0) return;

  const backdrop = document.createElement("div");
  backdrop.setAttribute("data-vk-lightbox", "true");
  backdrop.setAttribute("role", "dialog");
  backdrop.setAttribute("aria-modal", "true");
  backdrop.setAttribute("aria-label", "Pratinjau karya portofolio");
  backdrop.hidden = true;
  backdrop.style.cssText =
    "position:fixed;inset:0;z-index:9998;display:none;align-items:center;justify-content:center;padding:24px;background:rgba(15,23,42,0.78);";

  const panel = document.createElement("div");
  panel.style.cssText =
    "max-width:760px;width:100%;max-height:88vh;overflow:auto;border-radius:14px;background:var(--vk-color-surface,#ffffff);color:var(--vk-color-text,#0f172a);border:1px solid var(--vk-color-border,#cbd5e1);padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.35);";

  const head = document.createElement("div");
  head.style.cssText =
    "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;";

  const titleEl = document.createElement("h2");
  titleEl.style.cssText = "margin:0;font-size:18px;font-weight:700;";

  const headActions = document.createElement("div");
  headActions.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;";

  const navBtnCss =
    "min-height:36px;padding:6px 10px;border-radius:8px;border:1px solid var(--vk-color-border,#cbd5e1);background:var(--vk-color-surface-alt,#f1f5f9);color:var(--vk-color-text,#0f172a);cursor:pointer;font-size:12px;font-weight:600;";

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.textContent = "Sebelumnya";
  prevBtn.setAttribute("aria-label", "Karya sebelumnya");
  prevBtn.style.cssText = navBtnCss;

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.textContent = "Berikutnya";
  nextBtn.setAttribute("aria-label", "Karya berikutnya");
  nextBtn.style.cssText = navBtnCss;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.textContent = "Tutup";
  closeBtn.setAttribute("aria-label", "Tutup pratinjau karya");
  closeBtn.style.cssText = navBtnCss;

  const mediaWrap = document.createElement("div");
  mediaWrap.style.cssText = "margin-bottom:12px;";

  const descEl = document.createElement("p");
  descEl.style.cssText =
    "margin:0;font-size:14px;line-height:1.6;color:var(--vk-color-muted,#475569);";

  head.appendChild(titleEl);
  if (triggers.length > 1) {
    headActions.appendChild(prevBtn);
    headActions.appendChild(nextBtn);
  }
  headActions.appendChild(closeBtn);
  head.appendChild(headActions);
  panel.appendChild(head);
  panel.appendChild(mediaWrap);
  panel.appendChild(descEl);
  backdrop.appendChild(panel);
  document.body.appendChild(backdrop);

  let activeIndex = 0;
  let lastFocused: HTMLElement | null = null;
  const renderTrigger = (idx: number) => {
    const trigger = triggers[idx];
    if (!trigger) return;
    activeIndex = idx;
    const title =
      trigger.getAttribute("data-lightbox-title") ||
      trigger.getAttribute("aria-label") ||
      trigger.textContent?.trim() ||
      "Detail Karya";
    const desc = trigger.getAttribute("data-lightbox-desc") || "";

    titleEl.textContent =
      triggers.length > 1 ? `${title} (${idx + 1}/${triggers.length})` : title;
    descEl.textContent = desc;
    mediaWrap.textContent = "";

    const img = trigger.querySelector("img");
    if (img && img.src) {
      const clonedImg = document.createElement("img");
      clonedImg.src = img.src;
      clonedImg.alt = img.alt || title;
      clonedImg.style.cssText =
        "display:block;width:100%;max-height:52vh;object-fit:contain;border-radius:10px;";
      mediaWrap.appendChild(clonedImg);
    }
  };

  const closeModal = () => {
    backdrop.hidden = true;
    backdrop.style.display = "none";
    lastFocused?.focus();
  };

  const getVisibleTriggers = () =>
    triggers.filter((el) => {
      if (el.hidden) return false;
      let curr: HTMLElement | null = el.parentElement;
      while (curr) {
        if (curr.hidden) return false;
        curr = curr.parentElement;
      }
      return true;
    });

  const navigateLightbox = (delta: number) => {
    const visible = getVisibleTriggers();
    if (visible.length === 0) return;
    const currentEl = triggers[activeIndex];
    const currentPos = currentEl ? visible.indexOf(currentEl) : -1;
    const nextPos =
      currentPos === -1
        ? 0
        : (currentPos + delta + visible.length) % visible.length;
    const nextEl = visible[nextPos];
    const origIdx = nextEl ? triggers.indexOf(nextEl) : -1;
    if (origIdx >= 0) renderTrigger(origIdx);
  };

  prevBtn.addEventListener("click", () => {
    navigateLightbox(-1);
  });
  nextBtn.addEventListener("click", () => {
    navigateLightbox(1);
  });
  closeBtn.addEventListener("click", closeModal);
  backdrop.addEventListener("click", (ev) => {
    if (ev.target === backdrop) closeModal();
  });
  window.addEventListener("keydown", (ev) => {
    if (backdrop.hidden) return;
    if (ev.key === "Escape") {
      closeModal();
    } else if (ev.key === "ArrowLeft" && getVisibleTriggers().length > 1) {
      navigateLightbox(-1);
    } else if (ev.key === "ArrowRight" && getVisibleTriggers().length > 1) {
      navigateLightbox(1);
    }
  });

  triggers.forEach((trigger, idx) => {
    trigger.style.cursor = "pointer";
    trigger.addEventListener("click", (ev) => {
      ev.preventDefault();
      lastFocused = trigger;
      renderTrigger(idx);
      backdrop.hidden = false;
      backdrop.style.display = "flex";
      closeBtn.focus();
    });
  });
}

function bootTabsAndAccordions(): void {
  const tabRoots = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-tabs]"),
  );
  for (const root of tabRoots) {
    const tabs = Array.from(
      root.querySelectorAll<HTMLElement>('[role="tab"], [data-vk-tab]'),
    );
    const panels = Array.from(
      root.querySelectorAll<HTMLElement>('[role="tabpanel"], [data-vk-tab-panel]'),
    );
    if (tabs.length === 0 || panels.length === 0) continue;

    const activate = (idx: number) => {
      tabs.forEach((tab, i) => {
        const active = i === idx;
        tab.setAttribute("aria-selected", active ? "true" : "false");
        tab.setAttribute("tabindex", active ? "0" : "-1");
      });
      panels.forEach((panel, i) => {
        const active = i === idx;
        panel.hidden = !active;
        panel.style.display = active ? "" : "none";
      });
    };

    tabs.forEach((tab, idx) => {
      tab.style.cursor = "pointer";
      tab.addEventListener("click", () => activate(idx));
      tab.addEventListener("keydown", (ev) => {
        if (ev.key === "ArrowRight") {
          const next = (idx + 1) % tabs.length;
          activate(next);
          tabs[next]?.focus();
        } else if (ev.key === "ArrowLeft") {
          const prev = (idx - 1 + tabs.length) % tabs.length;
          activate(prev);
          tabs[prev]?.focus();
        }
      });
    });
  }

  const accRoots = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-accordion]"),
  );
  for (const root of accRoots) {
    const triggers = Array.from(
      root.querySelectorAll<HTMLElement>("[data-vk-accordion-trigger]"),
    );
    for (const trig of triggers) {
      trig.style.cursor = "pointer";
      trig.addEventListener("click", () => {
        const expanded = trig.getAttribute("aria-expanded") === "true";
        const targetId = trig.getAttribute("aria-controls");
        const panel = targetId
          ? document.getElementById(targetId)
          : (trig.nextElementSibling as HTMLElement | null);
        trig.setAttribute("aria-expanded", expanded ? "false" : "true");
        if (panel) {
          panel.hidden = expanded;
          panel.style.display = expanded ? "none" : "";
        }
      });
    }
  }
}

function bootCompareSliders(): void {
  const sliders = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-compare]"),
  );
  for (const root of sliders) {
    const overlay = root.querySelector<HTMLElement>("[data-vk-compare-after]");
    const range = root.querySelector<HTMLInputElement>('input[type="range"]');
    if (!overlay || !range) continue;
    const sync = () => {
      const raw = Number(range.value);
      const pct = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 50;
      overlay.style.clipPath = `inset(0 ${100 - pct}% 0 0)`;
    };
    range.addEventListener("input", sync);
    sync();
  }
}

function bootPortfolioPlugin(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const registry =
    window.__vkPluginsBooted &&
    typeof window.__vkPluginsBooted === "object" &&
    !(window.__vkPluginsBooted instanceof Node)
      ? window.__vkPluginsBooted
      : {};
  window.__vkPluginsBooted = registry;
  if (registry.portfolio === true) return;
  registry.portfolio = true;

  bootPortfolioFilters();
  bootPortfolioLightbox();
  bootTabsAndAccordions();
  bootCompareSliders();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootPortfolioPlugin, {
    once: true,
  });
} else {
  bootPortfolioPlugin();
}
