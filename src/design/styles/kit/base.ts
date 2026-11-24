import type { DesignPlatform } from "@/lib/schemas/design";

/**
 * Renders zero-specificity (`:where(...)`) base CSS for all DesignKit UI components.
 * Consumes `--vk-*` foundation tokens and `--vk-dna-*` style DNA variables so every
 * foundation x style combination renders with distinct geometry, edge, depth, density,
 * and typography while keeping skinCss focused on structural tells.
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
    // Layout utilities driven by Style DNA density
    `:where(.vk-stack) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-dna-stack-gap, var(--vk-space-3, 12px));
}`,
    `:where(.vk-cluster) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
}`,
    `:where(.vk-split) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-3, 12px);
}`,
    `:where(.vk-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--vk-dna-stack-gap, var(--vk-space-3, 12px));
}`,
    // Buttons
    `:where(.vk-btn) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--vk-space-2, 8px);
  min-height: ${tapMinHeight};
  padding: var(--vk-dna-pad-y, var(--vk-space-2, 8px)) var(--vk-dna-pad-x, var(--vk-space-4, 16px));
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  font-weight: 600;
  line-height: 1.25;
  text-transform: var(--vk-dna-label-case, none);
  letter-spacing: var(--vk-dna-label-tracking, 0em);
  text-decoration: none;
  border-radius: var(--vk-dna-radius-control, var(--vk-btn-radius));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  box-shadow: var(--vk-dna-shadow-rest, var(--vk-btn-shadow));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  color: var(--vk-color-text);
  cursor: pointer;
  user-select: none;
  transition: transform var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), color var(--vk-dur-fast) var(--vk-ease), opacity var(--vk-dur-fast) var(--vk-ease);
}`,
    `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    box-shadow: var(--vk-dna-shadow-hover, var(--vk-btn-shadow-hover));
  }
  :where(.vk-btn--ghost:hover:not(:disabled):not([aria-disabled="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-text) 6%, transparent);
    box-shadow: none;
  }
}`,
    `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"]), .vk-btn.vk-btn-pressed:not(:disabled):not([aria-disabled="true"])) {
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
  background: var(--vk-color-primary);
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}`,
    `:where(.vk-btn--secondary) {
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
  background-color: var(--vk-color-surface-alt);
  color: var(--vk-color-text);
}`,
    `:where(.vk-btn--ghost) {
  background: transparent;
  background-color: transparent;
  color: var(--vk-color-text);
  border-color: transparent;
  box-shadow: none;
}`,
    `:where(.vk-btn--danger) {
  background: var(--vk-color-danger);
  background-color: var(--vk-color-danger);
  color: var(--vk-color-bg);
  border-color: var(--vk-color-danger);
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
  padding: var(--vk-dna-pad-y, var(--vk-space-2, 8px)) var(--vk-dna-pad-x, var(--vk-space-4, 16px));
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
    // Cards & Stat & List Item
    `:where(.vk-card) {
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  color: var(--vk-color-text);
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  box-shadow: var(--vk-dna-shadow-rest, var(--vk-card-shadow));
  padding: var(--vk-dna-card-pad, var(--vk-space-4, 16px));
  transition: transform var(--vk-dur-base) var(--vk-ease), box-shadow var(--vk-dur-base) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-card--flat) {
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  box-shadow: none;
}`,
    `:where(.vk-card--raised) {
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  box-shadow: var(--vk-dna-shadow-hover, var(--vk-shadow-2));
}`,
    `:where(.vk-stat) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-1, 4px);
  padding: var(--vk-dna-card-pad, var(--vk-space-4, 16px));
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  box-shadow: var(--vk-dna-shadow-rest, none);
}`,
    `:where(.vk-stat strong) {
  font-family: var(--vk-dna-value-font, var(--vk-font-display));
  font-size: var(--vk-text-xl);
  font-weight: var(--vk-dna-heading-weight, 700);
  letter-spacing: var(--vk-dna-heading-tracking, -0.015em);
  line-height: 1.15;
  color: var(--vk-color-text);
}`,
    `:where(.vk-list-item) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  border-bottom: var(--vk-dna-divider, 1px solid var(--vk-color-border));
  color: var(--vk-color-text);
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    // Forms & Inputs
    `:where(.vk-form-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
  gap: var(--vk-dna-stack-gap, var(--vk-space-3, 12px));
}`,
    `:where(.vk-field) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-1, 4px);
}`,
    `:where(.vk-field > label, .vk-field > .vk-field-label) {
  font-size: var(--vk-text-xs);
  font-weight: 600;
  color: var(--vk-color-text);
  text-transform: var(--vk-dna-label-case, none);
  letter-spacing: var(--vk-dna-label-tracking, 0em);
}`,
    `:where(.vk-input-group) {
  display: flex;
  align-items: stretch;
  gap: 0;
}`,
    `:where(.vk-input, .vk-select, .vk-textarea) {
  width: 100%;
  min-height: ${mdMinHeight};
  padding: var(--vk-dna-pad-y, var(--vk-space-2, 8px)) var(--vk-space-3, 12px);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  line-height: 1.4;
  color: var(--vk-color-text);
  background-color: var(--vk-color-surface);
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  box-shadow: var(--vk-dna-shadow-inset, none);
  transition: border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-select) {
  cursor: pointer;
}`,
    // Style-differentiated custom dropdown (<details class="vk-dropdown">)
    `:where(.vk-dropdown) {
  position: relative;
  width: 100%;
}`,
    `:where(.vk-dropdown[open]) {
  z-index: 40;
}`,
    `:where(.vk-dropdown-trigger) {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-2, 8px);
  width: 100%;
  min-height: ${mdMinHeight};
  padding: var(--vk-dna-pad-y, var(--vk-space-2, 8px)) var(--vk-space-3, 12px);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-sm);
  line-height: 1.4;
  color: var(--vk-color-text);
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  background-color: var(--vk-color-surface);
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  box-shadow: var(--vk-dna-shadow-inset, none);
  cursor: pointer;
  user-select: none;
  transition: border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), transform var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-dropdown-trigger)::-webkit-details-marker {
  display: none;
}`,
    `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-trigger:hover) {
    border-color: var(--vk-color-primary);
    box-shadow: var(--vk-dna-shadow-hover, var(--vk-dna-shadow-inset, none));
  }
}`,
    `:where(.vk-dropdown[open] > .vk-dropdown-trigger) {
  border-color: var(--vk-color-accent);
}`,
    `:where(.vk-dropdown-trigger:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
  border-color: var(--vk-color-accent);
}`,
    `:where(.vk-dropdown-value) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}`,
    `:where(.vk-dropdown-chevron) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--vk-color-muted);
  transition: transform var(--vk-dur-fast) var(--vk-ease), color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-dropdown[open] > .vk-dropdown-trigger .vk-dropdown-chevron) {
  transform: rotate(180deg);
  color: var(--vk-color-primary);
}`,
    `:where(.vk-dropdown-menu) {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 45;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 6px;
  background: var(--vk-dna-dropdown-bg, var(--vk-color-surface));
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  border: var(--vk-dna-dropdown-border, 1px solid var(--vk-color-border));
  border-radius: var(--vk-dna-dropdown-radius, var(--vk-dna-radius-card, var(--vk-radius-md)));
  box-shadow: var(--vk-dna-dropdown-shadow, var(--vk-shadow-2));
}`,
    `:where(.vk-dropdown-option) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-2, 8px);
  width: 100%;
  min-height: ${compactMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  font-family: inherit;
  font-size: var(--vk-text-sm);
  font-weight: 500;
  line-height: 1.35;
  text-align: left;
  color: var(--vk-color-text);
  background: transparent;
  background-color: transparent;
  border: 1px solid transparent;
  border-radius: var(--vk-dna-dropdown-opt-radius, var(--vk-radius-sm));
  box-shadow: none;
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), transform var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-dropdown-option:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: -2px;
}`,
    `:where(.vk-dropdown-option-label) {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}`,
    `:where(.vk-dropdown-mark) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 14px;
  min-height: 14px;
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
    // Check, Radio, Switch, Range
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
  border: var(--vk-dna-edge-width, 1.5px) solid var(--vk-dna-edge-color, var(--vk-color-border));
  box-shadow: var(--vk-dna-shadow-inset, none);
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-check) {
  border-radius: var(--vk-dna-check-radius, var(--vk-radius-sm));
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
  border-radius: var(--vk-dna-switch-radius, 999px);
  background-color: var(--vk-color-border);
  border: var(--vk-dna-edge-width, 1px) solid var(--vk-dna-edge-color, transparent);
  box-shadow: var(--vk-dna-shadow-inset, none);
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
  border-radius: var(--vk-dna-switch-thumb-radius, 999px);
  background-color: var(--vk-color-surface);
  box-shadow: var(--vk-dna-shadow-rest, var(--vk-shadow-1));
  transition: transform var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-switch:checked) {
  background-color: var(--vk-color-primary);
  border-color: var(--vk-color-primary);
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
  line-height: 1.45;
}`,
    `:where(.vk-field-error) {
  font-size: var(--vk-text-xs);
  color: var(--vk-color-danger);
  font-weight: 500;
  line-height: 1.45;
}`,
    // Tabs & Segmented control
    `:where(.vk-tabs) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-2, 8px);
}`,
    `:where(.vk-segmented) {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
  border: var(--vk-dna-edge-width, 1px) solid var(--vk-dna-edge-color, var(--vk-color-border));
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
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  border: var(--vk-dna-edge-width, 1px) solid transparent;
  font-size: var(--vk-text-sm);
  font-weight: 500;
  text-transform: var(--vk-dna-label-case, none);
  letter-spacing: var(--vk-dna-label-tracking, 0em);
  color: var(--vk-color-muted);
  cursor: pointer;
  transition: color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-tab-label:hover) {
  color: var(--vk-color-text);
}`,
    `:where(.vk-tab-input:checked + .vk-tab-label) {
  color: var(--vk-color-primary-contrast);
  background-color: var(--vk-color-primary);
  border-color: var(--vk-color-primary);
  box-shadow: var(--vk-dna-shadow-rest, none);
}`,
    `:where(.vk-tab-input:focus-visible + .vk-tab-label) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    `:where(.vk-tab-panel) {
  flex-basis: 100%;
  width: 100%;
  display: none;
  padding: var(--vk-dna-card-pad, var(--vk-space-3, 12px));
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
}`,
    `:where(.vk-tabs:has(> .vk-tab-input:nth-of-type(1):checked) > .vk-tab-panel:nth-of-type(1), .vk-tabs:has(> .vk-tab-input:nth-of-type(2):checked) > .vk-tab-panel:nth-of-type(2), .vk-tabs:has(> .vk-tab-input:nth-of-type(3):checked) > .vk-tab-panel:nth-of-type(3), .vk-tabs:has(> .vk-tab-input:nth-of-type(4):checked) > .vk-tab-panel:nth-of-type(4), .vk-tabs:has(> .vk-tab-input:nth-of-type(5):checked) > .vk-tab-panel:nth-of-type(5), .vk-tab-input:checked + .vk-tab-label + .vk-tab-panel, .vk-tab-panel[data-active="true"]) {
  display: block;
}`,
    // Accordion
    `:where(.vk-accordion) {
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  box-shadow: var(--vk-dna-shadow-rest, none);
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
    // Tooltip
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
  border-radius: var(--vk-dna-radius-chip, var(--vk-radius-sm));
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
  font-size: var(--vk-text-xs);
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  z-index: 20;
  box-shadow: var(--vk-dna-shadow-rest, var(--vk-shadow-1));
  transition: opacity var(--vk-dur-fast) var(--vk-ease), transform var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-tooltip[data-tooltip]:focus-visible)::after {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}`,
    `@media (hover: hover) and (pointer: fine) {
  :where(.vk-tooltip[data-tooltip]:hover)::after {
    opacity: 1;
    transform: translateX(-50%) translateY(0);
  }
}`,
    // Badge & Chip
    `:where(.vk-badge) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-1, 4px);
  padding: 2px var(--vk-space-2, 8px);
  border-radius: var(--vk-dna-radius-badge, 999px);
  font-size: var(--vk-text-xs);
  font-weight: 600;
  line-height: 1.4;
  text-transform: var(--vk-dna-label-case, none);
  letter-spacing: var(--vk-dna-label-tracking, 0em);
  background-color: color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface));
  color: var(--vk-color-text);
  border: var(--vk-dna-edge-width, 1px) solid color-mix(in srgb, var(--vk-color-primary) 34%, var(--vk-dna-edge-color, var(--vk-color-border)));
}`,
    `:where(.vk-chip) {
  display: inline-flex;
  align-items: center;
  gap: var(--vk-space-1, 4px);
  min-height: ${chipMinHeight};
  padding: var(--vk-space-1, 4px) var(--vk-space-3, 12px);
  border-radius: var(--vk-dna-radius-chip, var(--vk-radius-sm));
  font-size: var(--vk-text-xs);
  font-weight: 500;
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
  color: var(--vk-color-text);
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-chip[data-active="true"]) {
  background: var(--vk-color-primary);
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}`,
    `:where(.vk-chip:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    // Alert, Toast, Dialog Preview
    `:where(.vk-alert) {
  display: flex;
  align-items: flex-start;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-space-3, 12px) var(--vk-space-4, 16px);
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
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
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  color: var(--vk-color-text);
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  box-shadow: var(--vk-dna-shadow-hover, var(--vk-shadow-2));
  font-size: var(--vk-text-sm);
}`,
    `:where(.vk-dialog-preview) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
  padding: var(--vk-dna-card-pad, var(--vk-space-5, 24px));
  border-radius: var(--vk-dna-radius-modal, var(--vk-radius-lg));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  background: var(--vk-dna-modal-bg, var(--vk-color-surface));
  color: var(--vk-color-text);
  box-shadow: var(--vk-dna-shadow-modal, var(--vk-shadow-2));
}`,
    // Zero-JS CRUD Modal, Sheet, & Confirm Dialog (:target)
    `:where(.vk-modal) {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: none;
  align-items: ${isMobile ? "flex-end" : "center"};
  justify-content: center;
  padding: ${isMobile ? "0" : "var(--vk-space-4, 16px)"};
}`,
    `:where(.vk-modal:target, .vk-modal[data-open="true"], .vk-confirm:target, .vk-confirm[data-open="true"]) {
  display: flex;
}`,
    `:where(.vk-modal-backdrop) {
  position: fixed;
  inset: 0;
  background-color: var(--vk-dna-backdrop-bg, color-mix(in srgb, var(--vk-color-text) 42%, transparent));
  cursor: pointer;
  text-decoration: none;
}`,
    `:where(.vk-modal-panel) {
  position: relative;
  z-index: 1;
  width: 100%;
  max-width: ${isMobile ? "100%" : "520px"};
  max-height: ${isMobile ? "88vh" : "86vh"};
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--vk-dna-stack-gap, var(--vk-space-4, 16px));
  padding: var(--vk-dna-card-pad, var(--vk-space-5, 24px));${isMobile ? "\n  padding-bottom: calc(var(--vk-dna-card-pad, 20px) + var(--vk-safe-bottom, 0px));" : ""}
  border-radius: ${isMobile ? "var(--vk-dna-radius-modal, 16px) var(--vk-dna-radius-modal, 16px) 0 0" : "var(--vk-dna-radius-modal, var(--vk-radius-lg))"};
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  background: var(--vk-dna-modal-bg, var(--vk-color-surface));
  color: var(--vk-color-text);
  box-shadow: var(--vk-dna-shadow-modal, var(--vk-shadow-2));
}`,
    `:where(.vk-sheet .vk-modal-panel) {
  max-width: 100%;
  border-radius: var(--vk-dna-radius-modal, 16px) var(--vk-dna-radius-modal, 16px) 0 0;
  padding-bottom: calc(var(--vk-dna-card-pad, 20px) + var(--vk-safe-bottom, 0px));
}`,
    `:where(.vk-confirm .vk-modal-panel) {
  max-width: ${isMobile ? "100%" : "420px"};
}`,
    `:where(.vk-modal-head) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--vk-space-3, 12px);
  padding-bottom: var(--vk-space-3, 12px);
  border-bottom: var(--vk-dna-divider, 1px solid var(--vk-color-border));
}`,
    `:where(.vk-modal-head h2, .vk-modal-head h3) {
  margin: 0;
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-lg);
  font-weight: var(--vk-dna-heading-weight, 700);
  letter-spacing: var(--vk-dna-heading-tracking, -0.015em);
  color: var(--vk-color-text);
}`,
    `:where(.vk-modal-body) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-dna-stack-gap, var(--vk-space-3, 12px));
}`,
    `:where(.vk-modal-foot) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: var(--vk-space-2, 8px);
  padding-top: var(--vk-space-3, 12px);
  border-top: var(--vk-dna-divider, 1px solid var(--vk-color-border));
}`,
    // Navigation, Sidebar, Breadcrumb, Pagination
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
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  color: var(--vk-color-muted);
  text-decoration: none;
  font-size: var(--vk-text-sm);
  font-weight: 500;
  cursor: pointer;
  transition: color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-nav a[aria-current="page"], .vk-nav [data-active="true"]) {
  color: var(--vk-color-text);
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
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
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  border-right: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
}`,
    `:where(.vk-sidebar a, .vk-sidebar button) {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--vk-space-2, 8px);
  min-height: ${tapMinHeight};
  padding: var(--vk-space-2, 8px) var(--vk-space-3, 12px);
  border: 1px solid transparent;
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  color: var(--vk-color-muted);
  text-decoration: none;
  cursor: pointer;
  transition: color var(--vk-dur-fast) var(--vk-ease), background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease), box-shadow var(--vk-dur-fast) var(--vk-ease), transform var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-sidebar a svg, .vk-sidebar button svg) {
  flex-shrink: 0;
  transition: transform var(--vk-dur-fast) var(--vk-ease), color var(--vk-dur-fast) var(--vk-ease), opacity var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"]) {
  color: var(--vk-color-text);
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
  background-color: var(--vk-color-surface-alt);
  font-weight: 600;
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
  border-radius: var(--vk-dna-radius-control, var(--vk-radius-sm));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-size: var(--vk-text-xs);
  text-decoration: none;
  cursor: pointer;
  transition: background-color var(--vk-dur-fast) var(--vk-ease), border-color var(--vk-dur-fast) var(--vk-ease);
}`,
    `:where(.vk-pagination [aria-current="page"]) {
  background: var(--vk-color-primary);
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  border-color: var(--vk-color-primary);
}`,
    `:where(.vk-pagination a:focus-visible, .vk-pagination button:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}`,
    // Table
    `:where(.vk-table) {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--vk-text-sm);
}`,
    `:where(.vk-table th, .vk-table td) {
  padding: var(--vk-dna-pad-y, var(--vk-space-2, 8px)) var(--vk-space-3, 12px);
  text-align: left;
  border-bottom: var(--vk-dna-divider, 1px solid var(--vk-color-border));
}`,
    `:where(.vk-table th) {
  font-size: var(--vk-text-xs);
  font-weight: 600;
  text-transform: var(--vk-dna-label-case, none);
  letter-spacing: var(--vk-dna-label-tracking, 0em);
  color: var(--vk-color-muted);
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
}`,
    `:where(.vk-table tbody tr:hover) {
  background-color: color-mix(in srgb, var(--vk-color-text) 3%, transparent);
}`,
    // Charts & Progress (composited transform animations, no height/width transitions)
    `:where(.vk-chart) {
  display: flex;
  align-items: flex-end;
  gap: var(--vk-space-2, 8px);
  height: 140px;
  min-height: 120px;
  padding: var(--vk-space-3, 12px);
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
  border: var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
}`,
    `:where(.vk-bar) {
  flex: 1;
  min-width: 12px;
  height: 100%;
  transform-origin: bottom;
  transform: scaleY(calc(var(--v, 50) / 100));
  background-color: var(--vk-chart-1);
  border-radius: var(--vk-dna-radius-chip, var(--vk-radius-sm)) var(--vk-dna-radius-chip, var(--vk-radius-sm)) 0 0;
  transition: transform var(--vk-dur-base) var(--vk-ease), opacity var(--vk-dur-fast) var(--vk-ease);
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
  border-radius: var(--vk-dna-radius-badge, 999px);
  background: var(--vk-dna-panel-bg, var(--vk-color-surface-alt));
  border: var(--vk-dna-edge-width, 1px) solid var(--vk-dna-edge-color, var(--vk-color-border));
  overflow: hidden;
}`,
    `:where(.vk-progress)::before {
  content: "";
  display: block;
  height: 100%;
  width: 100%;
  transform-origin: left;
  transform: scaleX(calc(var(--v, 0) / 100));
  background-color: var(--vk-color-primary);
  border-radius: inherit;
  transition: transform var(--vk-dur-base) var(--vk-ease);
}`,
    // States & Spinner
    `:where(.vk-state) {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-dna-card-pad, var(--vk-space-5, 24px));
  border-radius: var(--vk-dna-radius-card, var(--vk-radius-md));
  border: var(--vk-dna-edge-width, 1px) dashed var(--vk-dna-edge-color, var(--vk-color-border));
  background: var(--vk-dna-card-bg, var(--vk-color-surface));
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
    `:where(.nb-check > input[type="checkbox"], .nb-check > input[type="radio"], .cl-check > input[type="checkbox"], .cl-check > input[type="radio"], .gl-check > input[type="checkbox"], .gl-check > input[type="radio"], .mx-check > input[type="checkbox"], .mx-check > input[type="radio"], .nm-check > input[type="checkbox"], .nm-check > input[type="radio"]) {
  flex-shrink: 0;
}`,
  ].join("\n");
}
