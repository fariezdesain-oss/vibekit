import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import type {
  DropdownDna,
  DropdownMenuStyle,
  DropdownOpenMotion,
  DropdownOptionHover,
  DropdownSelectedMark,
  MotionProfile,
} from "@/design/styles/kit/types";

export const DROPDOWN_DNA_MAP: Record<DesignUiStyleSlug, DropdownDna> = {
  "neo-brutalism": {
    menuStyle: "hard-offset",
    optionHover: "left-accent",
    selectedMark: "pill-fill",
    openMotion: "drop-sm",
    menuRadius: "0px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "3px solid var(--vk-color-text)",
    menuShadow: "5px 5px 0 var(--vk-color-text)",
    optionRadius: "0px",
  },
  claymorphism: {
    menuStyle: "clay-pill",
    optionHover: "pill-tonal",
    selectedMark: "check",
    openMotion: "spring-pop",
    menuRadius: "24px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 55%, transparent)",
    menuShadow:
      "inset 0 4px 8px var(--vk-fx-highlight), inset 0 -4px 8px var(--vk-fx-shadow), 0 14px 28px var(--vk-fx-shadow)",
    optionRadius: "16px",
  },
  glassmorphism: {
    menuStyle: "glass-pane",
    optionHover: "glow-edge",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "20px",
    menuBg: "color-mix(in srgb, var(--vk-color-surface) 82%, transparent)",
    menuBorder:
      "1px solid color-mix(in srgb, var(--vk-fx-highlight) 70%, var(--vk-color-border))",
    menuShadow:
      "0 14px 32px color-mix(in srgb, var(--vk-color-text) 14%, transparent)",
    optionRadius: "12px",
  },
  "liquid-glass": {
    menuStyle: "glass-pane",
    optionHover: "pill-tonal",
    selectedMark: "check",
    openMotion: "spring-pop",
    menuRadius: "20px",
    menuBg: "color-mix(in srgb, var(--vk-color-surface) 84%, transparent)",
    menuBorder:
      "1px solid color-mix(in srgb, var(--vk-fx-highlight) 85%, var(--vk-color-primary))",
    menuShadow:
      "0 16px 36px color-mix(in srgb, var(--vk-color-text) 16%, transparent), inset 0 1px 0 var(--vk-fx-highlight)",
    optionRadius: "999px",
  },
  maximalism: {
    menuStyle: "bevel",
    optionHover: "glow-edge",
    selectedMark: "diamond",
    openMotion: "spring-pop",
    menuRadius: "18px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-text)",
    menuShadow:
      "4px 4px 0 var(--vk-color-accent), 8px 8px 0 var(--vk-color-text)",
    optionRadius: "10px",
  },
  neumorphism: {
    menuStyle: "neumorphic",
    optionHover: "inset-soft",
    selectedMark: "dot",
    openMotion: "fade",
    menuRadius: "18px",
    menuBg: "var(--vk-color-bg)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 50%, transparent)",
    menuShadow:
      "-6px -6px 14px var(--vk-fx-highlight), 6px 6px 14px var(--vk-fx-shadow)",
    optionRadius: "12px",
  },
};

function renderOpenMotionCss(
  openMotion: DropdownOpenMotion,
  motion: MotionProfile,
): string {
  const dur = `${Math.min(motion.baseMs, 240)}ms`;
  switch (openMotion) {
    case "none":
      return `:where(.vk-dropdown[open] > .vk-dropdown-menu) {\n  animation: none;\n}`;
    case "fade":
      return `@keyframes vk-dd-fade {
  from { opacity: 0; }
  to { opacity: 1; }
}
:where(.vk-dropdown[open] > .vk-dropdown-menu) {
  animation: vk-dd-fade ${dur} var(--vk-ease) both;
}`;
    case "drop-sm":
      return `@keyframes vk-dd-drop {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: translateY(0); }
}
:where(.vk-dropdown[open] > .vk-dropdown-menu) {
  animation: vk-dd-drop ${dur} var(--vk-ease) both;
}`;
    case "spring-pop":
      return `@keyframes vk-dd-pop {
  from { opacity: 0; transform: translateY(-6px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
:where(.vk-dropdown[open] > .vk-dropdown-menu) {
  transform-origin: top center;
  animation: vk-dd-pop ${dur} var(--vk-ease) both;
}`;
    default:
      return `:where(.vk-dropdown[open] > .vk-dropdown-menu) {\n  animation: none;\n}`;
  }
}

function renderMenuStyleCss(menuStyle: DropdownMenuStyle): string {
  switch (menuStyle) {
    case "neumorphic":
      return `:where(.vk-dropdown-menu) {
  padding: 8px;
  gap: 6px;
}
:where(.vk-dropdown-option[aria-selected="true"]) {
  box-shadow: inset 3px 3px 6px var(--vk-fx-shadow), inset -3px -3px 6px var(--vk-fx-highlight);
}`;
    case "clay-pill":
      return `:where(.vk-dropdown-menu) {
  padding: 8px;
  gap: 6px;
}`;
    case "glass-pane":
      return `:where(.vk-dropdown-menu) {
  padding: 6px;
  gap: 4px;
}`;
    case "hard-offset":
      return `:where(.vk-dropdown-menu) {
  padding: 4px;
  gap: 2px;
}
:where(.vk-dropdown[open] > .vk-dropdown-trigger) {
  border-color: var(--vk-color-text);
}`;
    default:
      return `:where(.vk-dropdown-menu) {
  padding: 6px;
  gap: 3px;
}`;
  }
}

function renderOptionHoverCss(optionHover: DropdownOptionHover): string {
  switch (optionHover) {
    case "pill-tonal":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface));
    color: var(--vk-color-text);
    transform: translateX(2px);
  }
}`;
    case "left-accent":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface));
    border-left: 3px solid var(--vk-color-text);
    color: var(--vk-color-text);
  }
}`;
    case "glow-edge":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-accent) 12%, var(--vk-color-surface));
    border-color: var(--vk-color-accent);
    color: var(--vk-color-text);
  }
}`;
    case "inset-soft":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-text) 5%, var(--vk-color-surface));
    box-shadow: inset 2px 2px 4px var(--vk-fx-shadow), inset -2px -2px 4px var(--vk-fx-highlight);
    color: var(--vk-color-text);
  }
}`;
    default:
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface));
    color: var(--vk-color-text);
  }
}`;
  }
}

function renderSelectedMarkCss(selectedMark: DropdownSelectedMark): string {
  switch (selectedMark) {
    case "check":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-weight: 600;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "";
  display: block;
  width: 11px;
  height: 11px;
  background-color: var(--vk-color-primary);
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
}`;
    case "dot":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-weight: 600;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "";
  display: block;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background-color: var(--vk-color-primary);
}`;
    case "pill-fill":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: var(--vk-color-primary);
  color: var(--vk-color-primary-contrast);
  font-weight: 600;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "";
  display: block;
  width: 10px;
  height: 10px;
  background-color: var(--vk-color-primary-contrast);
  clip-path: polygon(14% 44%, 0 65%, 50% 100%, 100% 16%, 80% 0%, 43% 62%);
}`;
    case "diamond":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 16%, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-weight: 700;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "";
  display: block;
  width: 8px;
  height: 8px;
  background-color: var(--vk-color-accent);
  transform: rotate(45deg);
}`;
    default:
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-weight: 600;
}`;
  }
}

export function renderDropdownKitCss(
  dropdown: DropdownDna,
  motion: MotionProfile,
): string {
  return [
    renderOpenMotionCss(dropdown.openMotion, motion),
    renderMenuStyleCss(dropdown.menuStyle),
    renderOptionHoverCss(dropdown.optionHover),
    renderSelectedMarkCss(dropdown.selectedMark),
  ]
    .filter(Boolean)
    .join("\n");
}
