import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const CRAFT_ORGANIC_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "organic-hand-drawn": `
:where(.vk-sig-hand-note) {
  padding: var(--vk-space-4, 16px);
  border: 2px solid var(--vk-color-text);
  border-radius: 20px 16px 24px 18px;
  background-color: var(--vk-color-surface-alt);
  box-shadow: 3px 4px 0 var(--vk-color-border);
}
`.trim(),

  "corporate-memphis": `
:where(.vk-sig-memphis-banner) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--vk-space-4, 16px);
  padding: var(--vk-space-5, 24px);
  border-radius: 24px;
  border: 2px solid color-mix(in srgb, var(--vk-color-primary) 30%, var(--vk-color-border));
  background-color: var(--vk-color-surface-alt);
}
:where(.vk-mobile .vk-sig-memphis-banner) {
  grid-template-columns: minmax(0, 1fr);
}
`.trim(),

  "collage-scrapbook": `
:where(.vk-sig-scrap-card) {
  position: relative;
  padding: var(--vk-space-5, 24px) var(--vk-space-4, 16px) var(--vk-space-4, 16px);
  border: 1.5px dashed var(--vk-color-text);
  border-radius: 4px;
  background-color: var(--vk-color-surface-alt);
  box-shadow: 4px 4px 0 var(--vk-fx-shadow);
  transform: rotate(-1deg);
  transition: transform var(--vk-dur-base) var(--vk-ease), box-shadow var(--vk-dur-base) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-scrap-card:hover) {
    transform: rotate(0deg) translateY(-2px);
    box-shadow: 6px 6px 0 var(--vk-fx-shadow);
  }
}
:where(.vk-sig-scrap-tape) {
  display: inline-block;
  margin-bottom: var(--vk-space-2, 8px);
  padding: 2px var(--vk-space-3, 12px);
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
}
`.trim(),
};

export function getCraftOrganicSkinCss(slug: DesignUiStyleSlug): string {
  return CRAFT_ORGANIC_SKINS[slug] ?? "";
}
