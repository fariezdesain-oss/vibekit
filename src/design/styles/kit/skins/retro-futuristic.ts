import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const RETRO_FUTURISTIC_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "pixel-art-8bit": `
:where(.vk-btn, .vk-card, .vk-input, .vk-select, .vk-textarea, .vk-check, .vk-radio, .vk-switch, .vk-badge, .vk-chip, .vk-alert, .vk-toast, .vk-dialog-preview, .vk-nav a, .vk-nav button, .vk-sidebar a, .vk-sidebar button, .vk-pagination a, .vk-pagination button, .vk-tab-label, .vk-tab-panel, .vk-accordion, .vk-progress, .vk-chart, .vk-bar, .vk-state, .vk-spinner) {
  border-radius: 0px;
}
:where(.vk-switch)::before,
:where(.vk-tooltip[data-tooltip])::after {
  border-radius: 0px;
}
:where(.vk-card, .vk-dialog-preview) {
  border: 3px solid var(--vk-color-text);
  box-shadow: inset 0 0 0 2px var(--vk-color-surface), 4px 4px 0 var(--vk-color-text);
  font-family: var(--vk-font-mono);
}
:where(.vk-btn) {
  font-family: var(--vk-font-mono);
  border: 3px solid var(--vk-color-text);
  box-shadow: 3px 3px 0 var(--vk-color-text);
  transition: transform var(--vk-dur-fast) steps(4, end), box-shadow var(--vk-dur-fast) steps(4, end);
}
:where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
  transform: translate(-2px, -2px);
  box-shadow: 5px 5px 0 var(--vk-color-text);
}
:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: translate(3px, 3px);
  box-shadow: 0 0 0 var(--vk-color-text);
}
:where(.vk-input, .vk-select, .vk-textarea, .vk-check, .vk-radio, .vk-switch, .vk-badge, .vk-chip, .vk-alert, .vk-toast, .vk-accordion, .vk-tab-panel, .vk-state, .vk-progress) {
  border: 2px solid var(--vk-color-text);
}
:where(.vk-tab-label) {
  font-family: var(--vk-font-mono);
  border: 2px solid var(--vk-color-text);
  color: var(--vk-color-text);
  background-color: var(--vk-color-surface-alt);
  transition: background-color var(--vk-dur-fast) steps(4, end), color var(--vk-dur-fast) steps(4, end);
}
:where(.vk-tab-input:checked + .vk-tab-label) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-text);
  box-shadow: 2px 2px 0 var(--vk-color-text);
}
:where(.vk-badge, .vk-chip, .vk-table th) {
  font-family: var(--vk-font-mono);
}
:where(.vk-chip[data-active="true"]) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-text);
  box-shadow: 2px 2px 0 var(--vk-color-text);
}
:where(.vk-table) {
  border: 2px solid var(--vk-color-text);
}
:where(.vk-table th) {
  color: var(--vk-color-text);
  border-bottom: 2px solid var(--vk-color-text);
}
:where(.vk-sig-pixel-meter) {
  height: 16px;
  border: 2px solid var(--vk-color-text);
  background-color: var(--vk-color-surface-alt);
  padding: 2px;
}
:where(.vk-sig-pixel-fill) {
  height: 100%;
  width: calc(var(--v, 64) * 1%);
  background-image: repeating-linear-gradient(90deg, var(--vk-color-primary) 0 12px, transparent 12px 16px);
}
:where(.vk-sig-pixel-step) {
  display: inline-flex;
  align-items: center;
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border: 2px solid var(--vk-color-text);
  background-color: var(--vk-color-surface);
  font-family: var(--vk-font-mono);
  transition: transform var(--vk-dur-base) steps(4, end);
}
:where(.vk-sig-pixel-step:hover) {
  transform: translateX(8px);
}
`.trim(),
};

export function getRetroFuturisticSkinCss(slug: DesignUiStyleSlug): string {
  return RETRO_FUTURISTIC_SKINS[slug] ?? "";
}
