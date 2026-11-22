import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const TRANSLUCENT_FLUID_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  glassmorphism: `
:where(.vk-card, .vk-dialog-preview, .vk-tab-panel, .vk-toast, .vk-accordion) {
  background-color: color-mix(in srgb, var(--vk-color-surface) 84%, transparent);
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 12%, var(--vk-color-border));
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 10px 26px var(--vk-fx-shadow);
  border-radius: var(--vk-radius-lg);
}
:where(.vk-card--raised, .vk-nav) {
  backdrop-filter: blur(16px);
}
:where(.vk-card--raised) {
  background-color: color-mix(in srgb, var(--vk-color-surface) 74%, transparent);
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 16%, var(--vk-color-border));
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 12px 32px var(--vk-fx-shadow);
}
:where(.vk-nav) {
  background-color: color-mix(in srgb, var(--vk-color-surface) 78%, transparent);
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 14%, var(--vk-color-border));
  border-radius: 999px;
  padding: var(--vk-space-1, 4px) var(--vk-space-2, 8px);
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 8px 24px var(--vk-fx-shadow);
}
:where(.vk-btn) {
  border-radius: 999px;
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 4px 14px var(--vk-fx-shadow);
}
:where(.vk-chip[data-active="true"]) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}
:where(.vk-tabs) {
  gap: var(--vk-space-2, 8px);
}
:where(.vk-tab-label) {
  border-radius: 999px;
  color: var(--vk-color-text);
  background-color: color-mix(in srgb, var(--vk-color-surface-alt) 82%, transparent);
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 10%, var(--vk-color-border));
}
:where(.vk-tab-input:checked + .vk-tab-label) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 4px 12px var(--vk-fx-shadow);
}
:where(.vk-sig-glass-stage) {
  padding: var(--vk-space-5, 24px);
  border-radius: var(--vk-radius-lg);
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 12%, var(--vk-color-border));
  background-image: radial-gradient(circle at 18% 24%, color-mix(in srgb, var(--vk-color-primary) 28%, transparent), transparent 52%), radial-gradient(circle at 84% 78%, color-mix(in srgb, var(--vk-color-accent) 26%, transparent), transparent 48%);
  background-color: var(--vk-color-surface-alt);
}
:where(.vk-sig-glass-pane) {
  padding: var(--vk-space-4, 16px);
  border-radius: var(--vk-radius-md);
  background-color: color-mix(in srgb, var(--vk-color-surface) 82%, transparent);
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 16%, var(--vk-color-border));
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 10px 28px var(--vk-fx-shadow);
}
`.trim(),
};

export function getTranslucentFluidSkinCss(slug: DesignUiStyleSlug): string {
  return TRANSLUCENT_FLUID_SKINS[slug] ?? "";
}
