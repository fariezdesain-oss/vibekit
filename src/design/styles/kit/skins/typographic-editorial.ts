import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const TYPOGRAPHIC_EDITORIAL_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "swiss-typographic": `
:where(.vk-nav a[aria-current="page"]) {
  border-left: 3px solid var(--vk-color-primary);
  padding-left: var(--vk-space-2, 8px);
}
:where(.vk-modal-panel) {
  border-top: 4px solid var(--vk-color-primary);
}
:where(.vk-sig-swiss-grid) {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: var(--vk-space-3, 12px);
  border-top: 2px solid var(--vk-color-text);
  border-bottom: 1px solid var(--vk-color-text);
  padding: var(--vk-space-4, 16px) 0;
}
:where(.vk-sig-swiss-index) {
  grid-column: span 4;
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-3xl);
  font-weight: 700;
  line-height: 1;
  color: var(--vk-color-primary);
}
:where(.vk-sig-swiss-body) {
  grid-column: span 8;
  border-left: 1px solid var(--vk-color-text);
  padding-left: var(--vk-space-4, 16px);
}
:where(.vk-mobile .vk-sig-swiss-index, .vk-mobile .vk-sig-swiss-body) {
  grid-column: span 12;
  border-left: none;
  padding-left: 0;
}
`.trim(),

  bauhaus: `
:where(.vk-btn--primary) {
  border-radius: 999px;
}
:where(.vk-modal-head) {
  border-bottom: 3px solid var(--vk-color-primary);
}
:where(.vk-sig-bauhaus-panel) {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--vk-space-4, 16px);
  padding: var(--vk-space-4, 16px);
  border: 2px solid var(--vk-color-text);
}
:where(.vk-sig-bauhaus-shapes) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-2, 8px);
}
:where(.vk-sig-bauhaus-circle) {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background-color: var(--vk-color-primary);
  border: 2px solid var(--vk-color-text);
}
:where(.vk-sig-bauhaus-square) {
  width: 36px;
  height: 36px;
  background-color: var(--vk-color-accent);
  border: 2px solid var(--vk-color-text);
}
`.trim(),

  "editorial-magazine": `
:where(.vk-card) {
  border-left: none;
  border-right: none;
  border-top: 2px solid var(--vk-color-text);
  border-bottom: 1px solid var(--vk-color-border);
}
:where(.vk-modal-panel) {
  border-top: 3px solid var(--vk-color-text);
}
:where(.vk-sig-editorial-article) {
  border-top: 2px solid var(--vk-color-text);
  border-bottom: 1px solid var(--vk-color-border);
  padding: var(--vk-space-5, 24px) 0;
}
:where(.vk-sig-editorial-dropcap)::first-letter {
  float: left;
  font-family: var(--vk-font-display);
  font-size: 2.5rem;
  line-height: 0.9;
  font-weight: 700;
  padding-right: var(--vk-space-2, 8px);
  color: var(--vk-color-primary);
}
:where(.vk-sig-editorial-quote) {
  margin: var(--vk-space-3, 12px) 0 0 0;
  padding: var(--vk-space-2, 8px) var(--vk-space-4, 16px);
  border-left: 3px solid var(--vk-color-primary);
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-md);
}
`.trim(),
};

export function getTypographicEditorialSkinCss(slug: DesignUiStyleSlug): string {
  return TYPOGRAPHIC_EDITORIAL_SKINS[slug] ?? "";
}
