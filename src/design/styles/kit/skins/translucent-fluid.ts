import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const TRANSLUCENT_FLUID_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  glassmorphism: `
:where(.vk-card--raised, .vk-modal-panel) {
  backdrop-filter: blur(16px);
}
:where(.vk-nav) {
  border-radius: 999px;
  padding: var(--vk-space-1, 4px) var(--vk-space-2, 8px);
  border: 1px solid color-mix(in srgb, var(--vk-fx-highlight) 70%, var(--vk-color-border));
}
:where(.vk-sig-glass-stage) {
  padding: var(--vk-space-5, 24px);
  border-radius: 18px;
  border: 1px solid color-mix(in srgb, var(--vk-color-text) 12%, var(--vk-color-border));
  background-image: radial-gradient(circle at 18% 24%, color-mix(in srgb, var(--vk-color-primary) 28%, transparent), transparent 52%), radial-gradient(circle at 84% 78%, color-mix(in srgb, var(--vk-color-accent) 26%, transparent), transparent 48%);
  background-color: var(--vk-color-surface-alt);
}
:where(.vk-sig-glass-pane) {
  padding: var(--vk-space-4, 16px);
  border-radius: 14px;
  background-color: color-mix(in srgb, var(--vk-color-surface) 82%, transparent);
  border: 1px solid color-mix(in srgb, var(--vk-fx-highlight) 60%, var(--vk-color-border));
  box-shadow: inset 0 1px 0 var(--vk-fx-highlight), 0 10px 28px var(--vk-fx-shadow);
}
`.trim(),

  "liquid-glass": `
:where(.vk-nav, .vk-modal-panel) {
  backdrop-filter: blur(20px) saturate(145%);
}
:where(.vk-nav) {
  border-radius: 999px;
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  border: 1px solid color-mix(in srgb, var(--vk-color-primary) 26%, var(--vk-fx-highlight));
}
:where(.vk-sig-liquid-capsule) {
  padding: var(--vk-space-4, 16px);
  border-radius: 28px;
  background-image: radial-gradient(ellipse at 16% 0%, color-mix(in srgb, var(--vk-color-primary) 22%, transparent), transparent 54%), radial-gradient(ellipse at 86% 100%, color-mix(in srgb, var(--vk-color-accent) 20%, transparent), transparent 50%);
  background-color: var(--vk-color-surface-alt);
  border: 1px solid color-mix(in srgb, var(--vk-color-primary) 28%, var(--vk-fx-highlight));
  box-shadow: inset 0 1px 1px var(--vk-fx-highlight), 0 14px 32px var(--vk-fx-shadow);
}
:where(.vk-sig-liquid-pill) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-2, 8px) var(--vk-space-4, 16px);
  border-radius: 999px;
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
  transition: transform var(--vk-dur-base) var(--vk-ease), box-shadow var(--vk-dur-base) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-liquid-pill:hover) {
    transform: translateY(-1px) scale(1.02);
    box-shadow: inset 0 1px 1px var(--vk-fx-highlight), 0 8px 20px var(--vk-fx-shadow);
  }
}
`.trim(),

  "aurora-mesh-gradient": `
:where(.vk-sig-aurora-stage) {
  padding: var(--vk-space-5, 24px);
  border-radius: 18px;
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
  background-image: radial-gradient(circle at 14% 20%, color-mix(in srgb, var(--vk-color-primary) 26%, transparent), transparent 48%), radial-gradient(circle at 86% 24%, color-mix(in srgb, var(--vk-color-accent) 24%, transparent), transparent 46%), radial-gradient(circle at 50% 92%, color-mix(in srgb, var(--vk-color-primary) 14%, transparent), transparent 50%);
}
:where(.vk-sig-aurora-card) {
  padding: var(--vk-space-4, 16px);
  border-radius: 14px;
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
  transition: transform var(--vk-dur-base) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-aurora-card:hover) {
    transform: translateY(-2px);
    border-color: var(--vk-color-primary);
  }
}
`.trim(),
};

export function getTranslucentFluidSkinCss(slug: DesignUiStyleSlug): string {
  return TRANSLUCENT_FLUID_SKINS[slug] ?? "";
}
