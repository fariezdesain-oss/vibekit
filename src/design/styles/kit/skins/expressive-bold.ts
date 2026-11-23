import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const EXPRESSIVE_BOLD_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  brutalism: `
:where(.vk-btn, .vk-card, .vk-input, .vk-select, .vk-textarea, .vk-check, .vk-radio, .vk-switch, .vk-badge, .vk-chip, .vk-alert, .vk-toast, .vk-dialog-preview, .vk-modal-panel, .vk-nav a, .vk-nav button, .vk-sidebar a, .vk-sidebar button, .vk-pagination a, .vk-pagination button, .vk-tab-label, .vk-tab-panel, .vk-accordion, .vk-progress, .vk-chart, .vk-bar, .vk-state, .vk-spinner) {
  border-radius: 0px;
}
:where(.vk-switch)::before,
:where(.vk-tooltip[data-tooltip])::after {
  border-radius: 0px;
}
:where(.vk-sig-brutal-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  border: 3px solid var(--vk-color-text);
}
:where(.vk-sig-brutal-cell) {
  padding: var(--vk-space-4, 16px);
  border: 1px solid var(--vk-color-text);
}
`.trim(),

  neubrutalism: `
:where(.vk-sig-sticker) {
  display: inline-flex;
  align-items: center;
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border: 2px solid var(--vk-color-text);
  box-shadow: 3px 3px 0 var(--vk-color-text);
  font-weight: 700;
  transform: rotate(-1.5deg);
  transition: transform var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-sticker:hover) {
    transform: rotate(0deg) translate(-1px, -1px);
    box-shadow: 4px 4px 0 var(--vk-color-text);
  }
}
`.trim(),

  maximalism: `
:where(.vk-card) {
  outline: 2px solid color-mix(in srgb, var(--vk-color-primary) 26%, transparent);
  outline-offset: -5px;
}
:where(.vk-sig-max-stack) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--vk-space-3, 12px);
}
:where(.vk-sig-max-card) {
  padding: var(--vk-space-4, 16px);
  border: 3px double var(--vk-color-text);
  border-radius: 12px;
  background-color: var(--vk-color-surface-alt);
  box-shadow: 4px 4px 0 var(--vk-color-primary);
}
:where(.vk-sig-max-num) {
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-3xl);
  font-weight: 800;
  line-height: 1;
  color: var(--vk-color-primary);
}
`.trim(),

  manga: `
:where(.vk-modal-panel) {
  border: 3px solid var(--vk-color-text);
  box-shadow: 7px 7px 0 var(--vk-color-text);
}
:where(.vk-sig-manga-panel) {
  padding: var(--vk-space-4, 16px);
  border: 3px solid var(--vk-color-text);
  border-radius: 2px;
  box-shadow: 4px 4px 0 var(--vk-color-text);
  background-color: var(--vk-color-surface-alt);
  background-image: radial-gradient(var(--vk-color-border) 1px, transparent 1px);
  background-size: 10px 10px;
}
:where(.vk-sig-manga-bubble) {
  display: inline-block;
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border: 2px solid var(--vk-color-text);
  border-radius: 12px;
  background-color: var(--vk-color-surface);
  font-weight: 700;
  box-shadow: 2px 2px 0 var(--vk-color-text);
}
`.trim(),
};

export function getExpressiveBoldSkinCss(slug: DesignUiStyleSlug): string {
  return EXPRESSIVE_BOLD_SKINS[slug] ?? "";
}
