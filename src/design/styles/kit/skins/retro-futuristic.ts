import type { DesignUiStyleSlug } from "@/design/styles/catalog";

export const RETRO_FUTURISTIC_SKINS: Partial<Record<DesignUiStyleSlug, string>> = {
  "retro-y2k": `
:where(.vk-sig-y2k-chrome) {
  border: 2px solid var(--vk-color-border);
  border-radius: 12px;
  overflow: hidden;
  background-color: var(--vk-color-surface);
  box-shadow: inset 0 2px 0 var(--vk-fx-highlight), 0 8px 18px var(--vk-fx-shadow);
}
:where(.vk-sig-y2k-bar) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border-bottom: 2px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
}
`.trim(),

  "cyberpunk-scifi": `
:where(.vk-card, .vk-modal-panel) {
  clip-path: polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px));
}
:where(.vk-btn, .vk-input, .vk-select, .vk-textarea, .vk-tab-label) {
  font-family: var(--vk-font-mono);
}
:where(.vk-sig-hud-panel) {
  padding: var(--vk-space-4, 16px);
  border: 1px solid var(--vk-color-primary);
  border-left: 4px solid var(--vk-color-accent);
  border-radius: 2px;
}
:where(.vk-sig-hud-metrics) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 150px), 1fr));
  gap: var(--vk-space-2, 8px);
  margin-top: var(--vk-space-3, 12px);
}
:where(.vk-sig-hud-cell) {
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
  font-family: var(--vk-font-mono);
}
`.trim(),

  "vaporwave-synthwave": `
:where(.vk-sig-vapor-stage) {
  padding: var(--vk-space-4, 16px);
  border-radius: 8px;
  border: 1px solid var(--vk-color-accent);
  background-color: var(--vk-color-surface-alt);
  background-image: linear-gradient(180deg, color-mix(in srgb, var(--vk-color-primary) 18%, transparent) 0%, transparent 52%), linear-gradient(color-mix(in srgb, var(--vk-color-accent) 12%, transparent) 1px, transparent 1px), linear-gradient(90deg, color-mix(in srgb, var(--vk-color-accent) 12%, transparent) 1px, transparent 1px);
  background-size: 100% 100%, 24px 24px, 24px 24px;
}
:where(.vk-sig-vapor-card) {
  padding: var(--vk-space-4, 16px);
  border-radius: 6px;
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
}
`.trim(),

  "pixel-art-8bit": `
:where(.vk-btn, .vk-card, .vk-input, .vk-select, .vk-textarea, .vk-check, .vk-radio, .vk-switch, .vk-badge, .vk-chip, .vk-alert, .vk-toast, .vk-dialog-preview, .vk-modal-panel, .vk-nav a, .vk-nav button, .vk-sidebar a, .vk-sidebar button, .vk-pagination a, .vk-pagination button, .vk-tab-label, .vk-tab-panel, .vk-accordion, .vk-progress, .vk-chart, .vk-bar, .vk-state, .vk-spinner) {
  border-radius: 0px;
}
:where(.vk-switch)::before,
:where(.vk-tooltip[data-tooltip])::after {
  border-radius: 0px;
}
:where(.vk-card, .vk-btn, .vk-tab-label, .vk-badge, .vk-chip, .vk-table th) {
  font-family: var(--vk-font-mono);
}
:where(.vk-sig-pixel-meter) {
  height: 16px;
  border: 2px solid var(--vk-color-text);
  background-color: var(--vk-color-surface-alt);
  padding: 2px;
}
:where(.vk-sig-pixel-fill) {
  height: 100%;
  width: 100%;
  transform-origin: left;
  transform: scaleX(calc(var(--v, 64) / 100));
  background-image: repeating-linear-gradient(90deg, var(--vk-color-primary) 0 12px, transparent 12px 16px);
}
:where(.vk-sig-pixel-step) {
  display: inline-flex;
  align-items: center;
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border: 2px solid var(--vk-color-text);
  font-family: var(--vk-font-mono);
  transition: transform var(--vk-dur-base) steps(4, end);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-sig-pixel-step:hover) {
    transform: translateX(6px);
  }
}
`.trim(),

  terminal: `
:where(.vk-card, .vk-btn, .vk-input, .vk-select, .vk-textarea, .vk-badge, .vk-chip, .vk-tab-label, .vk-table, .vk-modal-panel) {
  font-family: var(--vk-font-mono);
}
:where(.vk-modal-panel) {
  border-top: 2px solid var(--vk-color-primary);
}
:where(.vk-sig-terminal-shell) {
  padding: var(--vk-space-4, 16px);
  border: 1px solid var(--vk-color-primary);
  border-radius: 2px;
  font-family: var(--vk-font-mono);
}
:where(.vk-sig-terminal-prompt) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
}
`.trim(),
};

export function getRetroFuturisticSkinCss(slug: DesignUiStyleSlug): string {
  return RETRO_FUTURISTIC_SKINS[slug] ?? "";
}
