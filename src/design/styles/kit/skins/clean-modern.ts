import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const CLEAN_MODERN_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  minimalism: `
:where(.vk-card) {
  padding: var(--vk-space-5, 24px);
  border: 1px solid var(--vk-color-border);
  box-shadow: none;
}
:where(.vk-card--raised) {
  box-shadow: var(--vk-shadow-1);
}
:where(.vk-btn) {
  font-weight: 500;
  border-radius: var(--vk-radius-sm);
}
:where(.vk-btn--primary:hover:not(:disabled):not([aria-disabled="true"])) {
  opacity: 0.9;
}
:where(.vk-btn--ghost) {
  border-color: transparent;
  text-decoration: underline;
  text-underline-offset: 4px;
}
:where(.vk-tabs) {
  border-bottom: 1px solid var(--vk-color-border);
  gap: var(--vk-space-4, 16px);
}
:where(.vk-tab-label) {
  border: none;
  border-bottom: 2px solid transparent;
  border-radius: 0px;
  padding: var(--vk-space-2, 8px) var(--vk-space-1, 4px);
  background-color: transparent;
  color: var(--vk-color-text);
}
:where(.vk-tab-input:checked + .vk-tab-label) {
  background-color: transparent;
  border-color: transparent;
  border-bottom-color: var(--vk-color-primary);
  box-shadow: none;
  color: var(--vk-color-text);
  font-weight: 600;
}
:where(.vk-tab-panel) {
  border: none;
  border-top: 1px solid var(--vk-color-border);
  border-radius: 0px;
  padding: var(--vk-space-4, 16px) 0;
  background-color: transparent;
}
:where(.vk-badge) {
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
  font-weight: 500;
}
:where(.vk-chip[data-active="true"]) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}
:where(.vk-table th) {
  background-color: transparent;
  border-bottom: 2px solid var(--vk-color-border);
  padding: var(--vk-space-3, 12px);
}
:where(.vk-table td) {
  padding: var(--vk-space-3, 12px);
}
:where(.vk-sig-minimal-canvas) {
  border-top: 1px solid var(--vk-color-text);
  border-bottom: 1px solid var(--vk-color-border);
  padding: var(--vk-space-6, 32px) var(--vk-space-4, 16px);
  background-color: var(--vk-color-surface);
}
`.trim(),
};

export function getCleanModernSkinCss(slug: DesignUiStyleSlug): string {
  return CLEAN_MODERN_SKINS[slug] ?? "";
}
