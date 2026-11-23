import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const LAYOUT_SYSTEMS_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "bento-grid": `
:where(.vk-sig-bento-grid) {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: var(--vk-space-3, 12px);
}
:where(.vk-sig-bento-tile) {
  grid-column: span 4;
  padding: var(--vk-space-4, 16px);
  border-radius: 20px;
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface);
}
:where(.vk-sig-bento-tile--wide) {
  grid-column: span 8;
  background-color: var(--vk-color-surface-alt);
}
:where(.vk-mobile .vk-sig-bento-tile, .vk-mobile .vk-sig-bento-tile--wide) {
  grid-column: span 12;
}
`.trim(),

  "material-design": `
:where(.vk-btn) {
  position: relative;
  overflow: hidden;
}
:where(.vk-btn)::after {
  content: "";
  position: absolute;
  inset: 0;
  background-image: radial-gradient(circle, currentColor 12%, transparent 14%);
  opacity: 0;
  transform: scale(0.6);
  pointer-events: none;
  transition: opacity var(--vk-dur-slow) var(--vk-ease), transform var(--vk-dur-slow) var(--vk-ease);
}
:where(.vk-btn:active)::after {
  opacity: 0.14;
  transform: scale(2.2);
}
:where(.vk-sig-m3-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-4, 16px);
  border-radius: 16px;
  background-color: color-mix(in srgb, var(--vk-color-primary) 8%, var(--vk-color-surface));
  border: 1px solid var(--vk-color-border);
}
:where(.vk-sig-m3-fab) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  border-radius: 16px;
  box-shadow: 0 4px 12px var(--vk-fx-shadow);
}
`.trim(),

  "fluent-design": `
:where(.vk-tab-input:checked + .vk-tab-label) {
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  border-color: var(--vk-color-border);
  border-bottom: 2px solid var(--vk-color-primary);
}
:where(.vk-sig-fluent-list) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-2, 8px);
}
:where(.vk-sig-fluent-item) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-3, 12px);
  border-radius: 6px;
  border: 1px solid var(--vk-color-border);
  border-left: 3px solid var(--vk-color-primary);
  transition: border-color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-fluent-item:hover) {
    background-color: var(--vk-color-surface-alt);
    border-color: var(--vk-color-accent);
  }
}
`.trim(),

  "spatial-ui": `
:where(.vk-nav, .vk-modal-panel) {
  backdrop-filter: blur(22px);
}
:where(.vk-nav) {
  border-radius: 999px;
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  border: 1px solid var(--vk-fx-highlight);
  box-shadow: 0 10px 28px var(--vk-fx-shadow);
}
:where(.vk-sig-spatial-window) {
  padding: var(--vk-space-4, 16px);
  border-radius: 28px;
  border: 1px solid var(--vk-fx-highlight);
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 18px 40px var(--vk-fx-shadow);
  transition: transform var(--vk-dur-base) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-spatial-window:hover) {
    transform: translateY(-2px) scale(1.01);
  }
}
`.trim(),

  "material-you": `
:where(.vk-card--flat) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 13%, var(--vk-color-surface));
  box-shadow: none;
}
:where(.vk-sig-m3y-tonal) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-4, 16px);
  border-radius: 24px;
  background-color: color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface));
  border: 1px solid color-mix(in srgb, var(--vk-color-primary) 24%, var(--vk-color-border));
}
:where(.vk-sig-m3y-fab) {
  border-radius: 18px;
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
}
`.trim(),
};

export function getLayoutSystemsSkinCss(slug: DesignUiStyleSlug): string {
  return LAYOUT_SYSTEMS_SKINS[slug] ?? "";
}
