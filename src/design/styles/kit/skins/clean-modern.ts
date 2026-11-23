import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const CLEAN_MODERN_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  minimalism: `
:where(.vk-btn--ghost) {
  text-decoration: underline;
  text-underline-offset: 4px;
}
:where(.vk-tabs) {
  border-bottom: 1px solid var(--vk-color-border);
  gap: var(--vk-space-4, 16px);
}
:where(.vk-tab-label) {
  border-bottom: 2px solid transparent;
  border-radius: 0px;
  padding: var(--vk-space-2, 8px) var(--vk-space-1, 4px);
}
:where(.vk-tab-input:checked + .vk-tab-label) {
  background-color: transparent;
  color: var(--vk-color-text);
  border-color: transparent;
  border-bottom-color: var(--vk-color-primary);
}
:where(.vk-tab-panel) {
  border: none;
  border-top: 1px solid var(--vk-color-border);
  padding: var(--vk-space-4, 16px) 0;
  background: transparent;
}
:where(.vk-table th) {
  background: transparent;
  border-bottom: 2px solid var(--vk-color-border);
}
:where(.vk-sig-minimal-canvas) {
  border-top: 1px solid var(--vk-color-text);
  border-bottom: 1px solid var(--vk-color-border);
  padding: var(--vk-space-6, 32px) var(--vk-space-4, 16px);
}
`.trim(),

  "flat-design": `
:where(.vk-card, .vk-card--flat, .vk-card--raised, .vk-btn, .vk-toast, .vk-dialog-preview, .vk-modal-panel, .vk-tab-input:checked + .vk-tab-label) {
  box-shadow: none;
}
:where(.vk-switch)::before,
:where(.vk-tooltip[data-tooltip])::after {
  box-shadow: none;
}
:where(.vk-table tbody tr:nth-child(even)) {
  background-color: var(--vk-color-surface-alt);
}
:where(.vk-sig-flat-tiles) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
  gap: var(--vk-space-3, 12px);
}
:where(.vk-sig-flat-tile) {
  padding: var(--vk-space-4, 16px);
  border-radius: 4px;
  border: 2px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
}
:where(.vk-sig-flat-tile--primary) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}
`.trim(),

  "flat-2-0": `
:where(.vk-card--raised) {
  box-shadow: var(--vk-shadow-2);
}
:where(.vk-modal-panel) {
  box-shadow: 0 22px 46px var(--vk-fx-shadow);
}
:where(.vk-sig-flat2-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: var(--vk-space-3, 12px);
}
`.trim(),
};

export function getCleanModernSkinCss(slug: DesignUiStyleSlug): string {
  return CLEAN_MODERN_SKINS[slug] ?? "";
}
