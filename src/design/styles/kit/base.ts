import type { DesignPlatform } from "@/lib/schemas/design";

/**
 * Renders zero-specificity (`:where(...)`) base CSS for all DesignKit UI components.
 * Uses design tokens (`--vk-*`) so every foundation + style combination adapts cleanly.
 */
export function renderBaseKitCss(platform: DesignPlatform): string {
  const isMobile = platform === "mobile";
  const tapMinHeight = isMobile ? "44px" : "36px";
  const smMinHeight = isMobile ? "44px" : "32px";
  const mdMinHeight = isMobile ? "44px" : "38px";
  const lgMinHeight = "44px";
  const iconSize = isMobile ? "44px" : "36px";
  const compactMinHeight = isMobile ? "44px" : "34px";
  const chipMinHeight = isMobile ? "44px" : "28px";
  const rangeMinHeight = isMobile ? "44px" : "24px";

  return [
    `:where(.vk-btn) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--vk-space-2, 8px);
  min-height: ${tapMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-4, 16px);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  font-weight: 600;
  line-height: 1.25;
  text-decoration: none;
  border-radius: var(--vk-btn-radius);
  border: var(--vk-btn-border);
  box-shadow: var(--vk-btn-shadow);
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  cursor: pointer;
  user-select: none;
  transition: transform var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), color var(--vk-dur-fast) var(--vk-ease), opacity var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
  transform: var(--vk-btn-hover-transform);
  box-shadow: var(--vk-btn-shadow-hover);
}`,
    `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: var(--vk-btn-active-transform);
}`,
    `:where(.vk-btn:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-btn:disabled, .vk-btn[aria-disabled="true"]) {
  opacity: 0.55;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}`,
    `:where(.vk-btn--primary) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
}`,
    `:where(.vk-btn--secondary) {
  background-color: var(--vk-color-surface-alt);
  color: var(--vk-color-text);
}`,
    `:where(.vk-btn--ghost) {
  background-color: transparent;
  color: var(--vk-color-text);
  border-color: transparent;
  box-shadow: none;
}`,
    `:where(.vk-btn--ghost:hover:not(:disabled):not([aria-disabled="true"])) {
  background-color: color-mix(in srgb, var(--vk-color-text) 6%, transparent);
  box-shadow: none;
}`,
    `:where(.vk-btn--danger) {
  background-color: var(--vk-color-danger);
  color: var(--vk-color-bg);
}`,
    `:where(.vk-btn--icon) {
  width: ${iconSize};
  height: ${iconSize};
  min-width: ${iconSize};
  min-height: ${iconSize};
  padding: var(--vk-space-2, 8px);
}`,
    `:where(.vk-btn--sm) {
  min-height: ${smMinHeight};
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  font-size: var(--vk-text-xs);
}`,
    `:where(.vk-btn--md) {
  min-height: ${mdMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-4, 16px);
  font-size: var(--vk-text-sm);
}`,
    `:where(.vk-btn--lg) {
  min-height: ${lgMinHeight};
  padding: var(--vk-space-3, 12px) var(--vk-space-5, 24px);
  font-size: var(--vk-text-md);
}`,
    `:where(.vk-btn--loading) {
  position: relative;
  opacity: 0.8;
  cursor: wait;
}`,
    `:where(.vk-card) {
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  border-radius: var(--vk-radius-md);
  border: var(--vk-card-border);
  box-shadow: var(--vk-card-shadow);
  padding: var(--vk-space-4, 16px);
  transition: transform var(--vk-dur-base) var(--vk-ease), box-shadow var(--vk-dur-base) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-card--flat) {
  background-color: var(--vk-color-surface-alt);
  border: 1px solid var(--vk-color-border);
  box-shadow: none;
}`,
    `:where(.vk-card--raised) {
  background-color: var(--vk-color-surface);
  box-shadow: var(--vk-shadow-2);
}`,
    `:where(.vk-field) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-1, 4px);
}`,
    `:where(.vk-input, .vk-select, .vk-textarea) {
  width: 100%;
  min-height: ${mdMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  line-height: 1.4;
  color: var(--vk-color-text);
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
  border-radius: var(--vk-radius-sm);
  transition: border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-select) {
  cursor: pointer;
}`,
    `:where(.vk-textarea) {
  min-height: 88px;
  resize: vertical;
  line-height: 1.5;
}`,
    `:where(.vk-input, .vk-textarea)::placeholder {
  color: var(--vk-color-muted);
}`,
    `:where(.vk-input:focus-visible, .vk-select:focus-visible, .vk-textarea:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 1px;
  border-color: var(--vk-color-accent);
}`,
    `:where(.vk-input:disabled, .vk-select:disabled, .vk-textarea:disabled, .vk-input[aria-disabled="true"], .vk-select[aria-disabled="true"], .vk-textarea[aria-disabled="true"]) {
  opacity: 0.6;
  cursor: not-allowed;
  background-color: var(--vk-color-surface-alt);
}`,
    `:where(.vk-check, .vk-radio) {
  appearance: none;
  -webkit-appearance: none;${isMobile ? "\n  position: relative;" : ""}
  display: inline-grid;
  place-content: center;
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  margin: 0;
  background-color: var(--vk-color-surface);
  border: 1.5px solid var(--vk-color-border);
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-check) {
  border-radius: var(--vk-radius-sm);
}`,
    `:where(.vk-check:checked) {
  background-color: var(--vk-color-primary);
  border-color: var(--vk-color-primary);
}`,
    `:where(.vk-check:checked)::before {
  content: "";
  width: 10px;
  height: 10px;
  background-color: var(--vk-color-primary-contrast);
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
}`,
    `:where(.vk-radio) {
  border-radius: 999px;
}`,
    `:where(.vk-radio:checked) {
  border-color: var(--vk-color-primary);
  box-shadow: inset 0 0 0 4px var(--vk-color-primary);
}`,
    `:where(.vk-switch) {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  width: 40px;
  height: 22px;
  margin: 0;
  border-radius: 999px;
  background-color: var(--vk-color-border);
  border: 1px solid transparent;
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-switch)::before {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background-color: var(--vk-color-surface);
  box-shadow: var(--vk-shadow-1);
  transition: transform var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-switch:checked) {
  background-color: var(--vk-color-primary);
}`,
    `:where(.vk-switch:checked)::before {
  transform: translateX(18px);
}`,
    `:where(.vk-range) {
  width: 100%;
  min-height: ${rangeMinHeight};
  accent-color: var(--vk-color-primary);
  cursor: pointer;
}`,
    ...(isMobile
      ? [
          `:where(.vk-check, .vk-radio, .vk-switch)::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  min-width: 44px;
  min-height: 44px;
}`,
        ]
      : []),
    `:where(.vk-check:focus-visible, .vk-radio:focus-visible, .vk-switch:focus-visible, .vk-range:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-check:disabled, .vk-radio:disabled, .vk-switch:disabled, .vk-range:disabled, .vk-check[aria-disabled="true"], .vk-radio[aria-disabled="true"], .vk-switch[aria-disabled="true"], .vk-range[aria-disabled="true"]) {
  opacity: 0.55;
  cursor: not-allowed;
}`,
    `:where(.vk-field-help) {
  font-size: var(--vk-text-xs);
  color: var(--vk-color-muted);
  line-height: 1.4;
}`,
    `:where(.vk-field-error) {
  font-size: var(--vk-text-xs);
  color: var(--vk-color-danger);
  font-weight: 500;
  line-height: 1.4;
}`,
    `:where(.vk-tabs) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
}`,
    `:where(.vk-tab-input) {
  position: absolute;
  width: 1px;
  height: 1px;
  opacity: 0;
  pointer-events: none;
}`,
    `:where(.vk-tab-label) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: ${tapMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border-radius: var(--vk-radius-sm);
  border: 1px solid transparent;
  font-size: var(--vk-text-sm);
  font-weight: 500;
  color: var(--vk-color-muted);
  cursor: pointer;
  transition: color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-tab-label:hover) {
  color: var(--vk-color-text);
}`,
    `:where(.vk-tab-input:checked + .vk-tab-label) {
  color: var(--vk-color-text);
  background-color: var(--vk-color-surface);
  border-color: var(--vk-color-border);
  box-shadow: var(--vk-shadow-1);
}`,
    `:where(.vk-tab-input:focus-visible + .vk-tab-label) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-tab-panel) {
  flex-basis: 100%;
  width: 100%;
  display: none;
  padding: var(--vk-space-3, 12px);
  border-radius: var(--vk-radius-md);
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
}`,
    `:where(.vk-tabs:has(> .vk-tab-input:nth-of-type(1):checked) > .vk-tab-panel:nth-of-type(1), .vk-tabs:has(> .vk-tab-input:nth-of-type(2):checked) > .vk-tab-panel:nth-of-type(2), .vk-tabs:has(> .vk-tab-input:nth-of-type(3):checked) > .vk-tab-panel:nth-of-type(3), .vk-tabs:has(> .vk-tab-input:nth-of-type(4):checked) > .vk-tab-panel:nth-of-type(4), .vk-tabs:has(> .vk-tab-input:nth-of-type(5):checked) > .vk-tab-panel:nth-of-type(5), .vk-tab-input:checked + .vk-tab-label + .vk-tab-panel, .vk-tab-panel[data-active="true"]) {
  display: block;
}`,
    `:where(.vk-accordion) {
  border: 1px solid var(--vk-color-border);
  border-radius: var(--vk-radius-md);
  background-color: var(--vk-color-surface);
  overflow: hidden;
}`,
    `:where(.vk-accordion > summary) {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-2, 8px);
  min-height: ${isMobile ? "44px" : "40px"};
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  font-weight: 600;
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-accordion > summary)::-webkit-details-marker {
  display: none;
}`,
    `:where(.vk-accordion > summary)::after {
  content: "+";
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-md);
  color: var(--vk-color-muted);
}`,
    `:where(.vk-accordion[open] > summary)::after {
  content: "-";
}`,
    `:where(.vk-accordion > summary:hover) {
  background-color: var(--vk-color-surface-alt);
}`,
    `:where(.vk-accordion > summary:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: -2px;
}`,
    `:where(.vk-accordion[open] > :not(summary)) {
  padding: 0 var(--vk-space-4, 16px) var(--vk-space-4, 16px);
  color: var(--vk-color-muted);
}`,
    `:where(.vk-tooltip) {
  position: relative;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}`,
    `:where(.vk-tooltip:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-tooltip[data-tooltip])::after {
  content: attr(data-tooltip);
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%) translateY(4px);
  padding: var(--vk-space-1, 4px) var(--vk-space-2, 8px);
  border-radius: var(--vk-radius-sm);
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
  font-size: var(--vk-text-xs);
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  z-index: 20;
  box-shadow: var(--vk-shadow-1);
  transition: opacity var(--vk-dur-fast) var(--vk-ease), transform var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-tooltip[data-tooltip]:hover, .vk-tooltip[data-tooltip]:focus-visible)::after {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}`,
    `:where(.vk-badge) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-1, 4px);
  padding: 2px var(--vk-space-2, 8px);
  border-radius: 999px;
  font-size: var(--vk-text-xs);
  font-weight: 600;
  line-height: 1.4;
  background-color: color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface));
  color: var(--vk-color-text);
  border: 1px solid color-mix(in srgb, var(--vk-color-primary) 30%, var(--vk-color-border));
}`,
    `:where(.vk-chip) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-1, 4px);
  min-height: ${chipMinHeight};
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  border-radius: var(--vk-radius-sm);
  font-size: var(--vk-text-xs);
  font-weight: 500;
  background-color: var(--vk-color-surface-alt);
  color: var(--vk-color-text);
  border: 1px solid var(--vk-color-border);
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-chip:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-alert) {
  display: flex;
  align-items: flex-start;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  border-radius: var(--vk-radius-md);
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface-alt);
  color: var(--vk-color-text);
  font-size: var(--vk-text-sm);
}`,
    `:where(.vk-alert--info) {
  border-color: color-mix(in srgb, var(--vk-color-accent) 45%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-accent) 10%, var(--vk-color-surface));
}`,
    `:where(.vk-alert--success) {
  border-color: color-mix(in srgb, var(--vk-color-success) 45%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-success) 10%, var(--vk-color-surface));
}`,
    `:where(.vk-alert--warning) {
  border-color: color-mix(in srgb, var(--vk-color-warning) 45%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-warning) 10%, var(--vk-color-surface));
}`,
    `:where(.vk-alert--danger) {
  border-color: color-mix(in srgb, var(--vk-color-danger) 45%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-danger) 10%, var(--vk-color-surface));
}`,
    `:where(.vk-toast) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  border-radius: var(--vk-radius-md);
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  border: 1px solid var(--vk-color-border);
  box-shadow: var(--vk-shadow-2);
  font-size: var(--vk-text-sm);
}`,
    `:where(.vk-dialog-preview) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-5, 24px);
  border-radius: var(--vk-radius-lg);
  border: var(--vk-card-border);
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  box-shadow: var(--vk-shadow-2);
}`,
    `:where(.vk-nav) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
}`,
    `:where(.vk-nav a, .vk-nav button) {
  display: inline-flex;
  align-items: center;
  min-height: ${compactMinHeight};
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  border-radius: var(--vk-radius-sm);
  color: var(--vk-color-muted);
  text-decoration: none;
  font-size: var(--vk-text-sm);
  font-weight: 500;
  cursor: pointer;
  transition: color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-nav a[aria-current="page"], .vk-nav [data-active="true"]) {
  color: var(--vk-color-text);
  background-color: var(--vk-color-surface-alt);
}`,
    `:where(.vk-nav a:focus-visible, .vk-nav button:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-sidebar) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-1, 4px);
  padding: var(--vk-space-3, 12px);
  background-color: var(--vk-color-surface);
  border-right: 1px solid var(--vk-color-border);
}`,
    `:where(.vk-sidebar a, .vk-sidebar button) {
  display: flex;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  min-height: ${tapMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border-radius: var(--vk-radius-sm);
  color: var(--vk-color-muted);
  text-decoration: none;
  cursor: pointer;
  transition: color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-sidebar a:focus-visible, .vk-sidebar button:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-breadcrumb) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  font-size: var(--vk-text-xs);
  color: var(--vk-color-muted);
}`,
    `:where(.vk-breadcrumb a) {
  display: inline-flex;
  align-items: center;${isMobile ? "\n  min-height: 44px;" : ""}
  color: var(--vk-color-muted);
  text-decoration: none;
  cursor: pointer;
}`,
    `:where(.vk-breadcrumb a:hover) {
  color: var(--vk-color-text);
  text-decoration: underline;
}`,
    `:where(.vk-breadcrumb a:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-pagination) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-1, 4px);
}`,
    `:where(.vk-pagination a, .vk-pagination button) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: ${compactMinHeight};
  min-height: ${compactMinHeight};
  padding: 0 var(--vk-space-2, 8px);
  border-radius: var(--vk-radius-sm);
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  font-size: var(--vk-text-xs);
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-pagination [aria-current="page"]) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}`,
    `:where(.vk-pagination a:focus-visible, .vk-pagination button:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--vk-text-sm);
}`,
    `:where(.vk-table th, .vk-table td) {
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  text-align: left;
  border-bottom: 1px solid var(--vk-color-border);
}`,
    `:where(.vk-table th) {
  font-size: var(--vk-text-xs);
  font-weight: 600;
  color: var(--vk-color-muted);
  background-color: var(--vk-color-surface-alt);
}`,
    `:where(.vk-table tbody tr:hover) {
  background-color: color-mix(in srgb, var(--vk-color-text) 3%, transparent);
}`,
    `:where(.vk-chart) {
  display: flex;
  align-items: flex-end;
  gap: var(--vk-space-2, 8px);
  height: 140px;
  min-height: 120px;
  padding: var(--vk-space-3, 12px);
  background-color: var(--vk-color-surface);
  border: 1px solid var(--vk-color-border);
  border-radius: var(--vk-radius-md);
}`,
    `:where(.vk-bar) {
  flex: 1;
  min-width: 12px;
  height: calc(var(--v, 50) * 1%);
  background-color: var(--vk-chart-1);
  border-radius: var(--vk-radius-sm) var(--vk-radius-sm) 0 0;
  transition: height var(--vk-dur-base) var(--vk-ease), opacity var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-bar:nth-child(4n + 2)) {
  background-color: var(--vk-chart-2);
}`,
    `:where(.vk-bar:nth-child(4n + 3)) {
  background-color: var(--vk-chart-3);
}`,
    `:where(.vk-bar:nth-child(4n + 4)) {
  background-color: var(--vk-chart-4);
}`,
    `:where(.vk-progress) {
  position: relative;
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background-color: var(--vk-color-surface-alt);
  border: 1px solid var(--vk-color-border);
  overflow: hidden;
}`,
    `:where(.vk-progress)::before {
  content: "";
  display: block;
  height: 100%;
  width: calc(var(--v, 0) * 1%);
  background-color: var(--vk-color-primary);
  border-radius: inherit;
  transition: width var(--vk-dur-base) var(--vk-ease);
}`,
    `:where(.vk-state) {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-5, 24px);
  border-radius: var(--vk-radius-md);
  border: 1px dashed var(--vk-color-border);
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
}`,
    `:where(.vk-state[data-state="empty"]) {
  border-style: dashed;
}`,
    `:where(.vk-state[data-state="loading"]) {
  border-style: solid;
  color: var(--vk-color-muted);
}`,
    `:where(.vk-state[data-state="error"]) {
  border-style: solid;
  border-color: color-mix(in srgb, var(--vk-color-danger) 45%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-danger) 8%, var(--vk-color-surface));
}`,
    `:where(.vk-state[data-state="success"]) {
  border-style: solid;
  border-color: color-mix(in srgb, var(--vk-color-success) 45%, var(--vk-color-border));
  background-color: color-mix(in srgb, var(--vk-color-success) 8%, var(--vk-color-surface));
}`,
    `:where(.vk-spinner) {
  display: inline-block;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  border: 2px solid color-mix(in srgb, var(--vk-color-text) 20%, transparent);
  border-top-color: var(--vk-color-primary);
}`,
  ].join("\n");
}
