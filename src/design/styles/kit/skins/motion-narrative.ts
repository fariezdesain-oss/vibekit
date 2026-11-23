import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const MOTION_NARRATIVE_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "kinetic-typography": `
:where(.vk-sig-kinetic-hero) {
  padding: var(--vk-space-5, 24px);
  border: 2px solid var(--vk-color-text);
  border-radius: 4px;
}
:where(.vk-sig-kinetic-word) {
  display: inline-block;
  font-family: var(--vk-font-display);
  font-size: clamp(1.75rem, 4vw, 2.75rem);
  line-height: 1.05;
  font-weight: 800;
  letter-spacing: -0.03em;
  transition: transform var(--vk-dur-base) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-kinetic-hero:hover .vk-sig-kinetic-word) {
    transform: translateX(6px);
  }
}
@media (prefers-reduced-motion: reduce) {
  :where(.vk-sig-kinetic-word) {
    transition: none;
    transform: none;
  }
}
`.trim(),

  scrollytelling: `
:where(.vk-sig-story-rail) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
  border-left: 3px solid var(--vk-color-primary);
  padding-left: var(--vk-space-4, 16px);
}
:where(.vk-sig-story-step) {
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  border-radius: 12px;
  border: 1px solid var(--vk-color-border);
}
:where(.vk-sig-story-num) {
  font-family: var(--vk-font-mono);
  font-weight: 700;
  color: var(--vk-color-primary);
}
`.trim(),

  "gamified-ui": `
:where(.vk-card, .vk-modal-panel) {
  border-bottom-width: 5px;
}
:where(.vk-sig-gamified-quest) {
  padding: var(--vk-space-4, 16px);
  border: 2px solid var(--vk-color-border);
  border-bottom-width: 5px;
  border-radius: 16px;
}
:where(.vk-sig-gamified-xp) {
  height: 14px;
  border-radius: 999px;
  border: 2px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
  overflow: hidden;
}
:where(.vk-sig-gamified-xp-fill) {
  height: 100%;
  width: 100%;
  transform-origin: left;
  transform: scaleX(calc(var(--v, 68) / 100));
  background-color: var(--vk-color-primary);
}
`.trim(),

  "generative-ai-adaptive": `
:where(.vk-sig-ai-command) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-3, 12px);
  border-radius: 14px;
  border: 2px solid var(--vk-color-accent);
}
:where(.vk-sig-ai-suggestion) {
  padding: var(--vk-space-3, 12px);
  border-radius: 12px;
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
}
`.trim(),
};

export function getMotionNarrativeSkinCss(slug: DesignUiStyleSlug): string {
  return MOTION_NARRATIVE_SKINS[slug] ?? "";
}
