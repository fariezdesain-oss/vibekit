import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const EXPRESSIVE_BOLD_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  neubrutalism: `
:where(.vk-card, .vk-dialog-preview, .vk-tab-panel) {
  border: 2px solid var(--vk-color-text);
  box-shadow: 4px 4px 0 var(--vk-color-text);
  border-radius: var(--vk-radius-sm);
}
:where(.vk-card--flat) {
  background-color: var(--vk-color-surface-alt);
  border: 2px solid var(--vk-color-text);
  box-shadow: 2px 2px 0 var(--vk-color-text);
}
:where(.vk-btn) {
  border: 2px solid var(--vk-color-text);
  box-shadow: 3px 3px 0 var(--vk-color-text);
  font-weight: 700;
  border-radius: var(--vk-radius-sm);
}
:where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
  transform: translate(-2px, -2px);
  box-shadow: 5px 5px 0 var(--vk-color-text);
}
:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: translate(3px, 3px);
  box-shadow: 0 0 0 var(--vk-color-text);
}
:where(.vk-input, .vk-select, .vk-textarea, .vk-accordion, .vk-state) {
  border: 2px solid var(--vk-color-text);
  box-shadow: 2px 2px 0 var(--vk-color-text);
}
:where(.vk-check, .vk-radio, .vk-switch) {
  border: 2px solid var(--vk-color-text);
}
:where(.vk-badge, .vk-chip, .vk-toast, .vk-alert) {
  border: 2px solid var(--vk-color-text);
  box-shadow: 2px 2px 0 var(--vk-color-text);
  font-weight: 700;
}
:where(.vk-chip[data-active="true"]) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-text);
}
:where(.vk-tab-label) {
  border: 2px solid var(--vk-color-text);
  background-color: var(--vk-color-surface-alt);
  color: var(--vk-color-text);
  font-weight: 600;
}
:where(.vk-tab-input:checked + .vk-tab-label) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-text);
  box-shadow: 2px 2px 0 var(--vk-color-text);
  font-weight: 700;
}
:where(.vk-table) {
  border: 2px solid var(--vk-color-text);
}
:where(.vk-table th) {
  background-color: var(--vk-color-surface-alt);
  color: var(--vk-color-text);
  border-bottom: 2px solid var(--vk-color-text);
  font-weight: 700;
}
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
:where(.vk-sig-sticker:hover) {
  transform: rotate(0deg) translate(-1px, -1px);
  box-shadow: 4px 4px 0 var(--vk-color-text);
}
`.trim(),
};

export function getExpressiveBoldSkinCss(slug: DesignUiStyleSlug): string {
  return EXPRESSIVE_BOLD_SKINS[slug] ?? "";
}
