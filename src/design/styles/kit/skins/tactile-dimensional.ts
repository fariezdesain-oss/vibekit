import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const TACTILE_DIMENSIONAL_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  skeuomorphism: `
:where(.vk-sig-skeuo-deck) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-4, 16px);
  padding: var(--vk-space-4, 16px);
  border-radius: 12px;
  border: 1px solid var(--vk-color-border);
  background-image: linear-gradient(180deg, var(--vk-color-surface) 0%, var(--vk-color-surface-alt) 100%);
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 8px 18px var(--vk-fx-shadow);
}
:where(.vk-sig-skeuo-dial) {
  width: 52px;
  height: 52px;
  border-radius: 999px;
  border: 2px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
  box-shadow: inset 0 2px 4px var(--vk-fx-highlight), 0 4px 8px var(--vk-fx-shadow);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
}
`.trim(),

  neumorphism: `
:where(.vk-card--flat) {
  box-shadow: inset 4px 4px 8px var(--vk-fx-shadow), inset -4px -4px 8px var(--vk-fx-highlight);
}
:where(.vk-sig-neu-well) {
  padding: var(--vk-space-4, 16px);
  border-radius: 18px;
  background-color: var(--vk-color-bg);
  box-shadow: inset 5px 5px 10px var(--vk-fx-shadow), inset -5px -5px 10px var(--vk-fx-highlight);
}
`.trim(),

  claymorphism: `
:where(.vk-sig-clay-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-3, 12px);
}
:where(.vk-sig-clay-avatar) {
  width: 48px;
  height: 48px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  box-shadow: 0 8px 16px var(--vk-fx-shadow), inset 0 -4px 8px var(--vk-fx-shadow), inset 0 4px 8px var(--vk-fx-highlight);
}
:where(.vk-sig-clay-chip) {
  padding: var(--vk-space-2, 8px) var(--vk-space-4, 16px);
  border-radius: 999px;
  background-color: var(--vk-color-surface-alt);
  font-weight: 600;
  box-shadow: 0 6px 14px var(--vk-fx-shadow), inset 0 -3px 6px var(--vk-fx-shadow), inset 0 3px 6px var(--vk-fx-highlight);
}
`.trim(),

  "isometric-3d": `
:where(.vk-card, .vk-modal-panel) {
  border-bottom-width: 5px;
}
:where(.vk-sig-iso-deck) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
  gap: var(--vk-space-3, 12px);
}
:where(.vk-sig-iso-tile) {
  padding: var(--vk-space-4, 16px);
  border-radius: 10px;
  border: 1px solid var(--vk-color-border);
  border-bottom: 5px solid var(--vk-color-primary);
  background-color: var(--vk-color-surface-alt);
  box-shadow: 0 6px 14px var(--vk-fx-shadow);
}
`.trim(),
};

export function getTactileDimensionalSkinCss(slug: DesignUiStyleSlug): string {
  return TACTILE_DIMENSIONAL_SKINS[slug] ?? "";
}
