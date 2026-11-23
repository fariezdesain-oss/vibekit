import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const TONE_CONTRAST_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "dark-mode": `
:where(.vk-card--raised) {
  background-color: color-mix(in srgb, var(--vk-color-text) 5%, var(--vk-color-surface));
  border-color: color-mix(in srgb, var(--vk-color-text) 18%, var(--vk-color-border));
}
:where(.vk-modal-panel) {
  background-color: color-mix(in srgb, var(--vk-color-text) 4%, var(--vk-color-surface));
}
:where(.vk-sig-dark-tiers) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
  gap: var(--vk-space-3, 12px);
}
:where(.vk-sig-dark-tier) {
  padding: var(--vk-space-3, 12px);
  border-radius: 8px;
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
}
`.trim(),

  monochromatic: `
:where(.vk-card--flat) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 9%, var(--vk-color-surface));
}
:where(.vk-btn--secondary) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 13%, var(--vk-color-surface));
}
:where(.vk-sig-mono-scale) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
  gap: var(--vk-space-2, 8px);
}
:where(.vk-sig-mono-step) {
  padding: var(--vk-space-3, 12px);
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--vk-color-primary) 28%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface));
}
:where(.vk-sig-mono-step--solid) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}
`.trim(),

  "high-contrast": `
:where(.vk-btn:focus-visible, .vk-input:focus-visible, .vk-select:focus-visible, .vk-textarea:focus-visible, .vk-check:focus-visible, .vk-radio:focus-visible, .vk-switch:focus-visible, .vk-chip:focus-visible, .vk-tab-input:focus-visible + .vk-tab-label) {
  outline: 3px solid var(--vk-color-text);
  outline-offset: 3px;
}
:where(.vk-modal-panel) {
  border-width: 3px;
}
:where(.vk-sig-hc-box) {
  padding: var(--vk-space-4, 16px);
  border: 2px solid var(--vk-color-text);
  border-radius: 4px;
}
`.trim(),
};

export function getToneContrastSkinCss(slug: DesignUiStyleSlug): string {
  return TONE_CONTRAST_SKINS[slug] ?? "";
}
