import type { MotionProfile, StyleDial } from "@/design/styles/kit/types";

const REDUCED_MOTION_TARGETS = [
  ".vk-btn",
  ".vk-card",
  ".vk-input",
  ".vk-select",
  ".vk-textarea",
  ".vk-check",
  ".vk-radio",
  ".vk-switch",
  ".vk-range",
  ".vk-chip",
  ".vk-tab-label",
  ".vk-tab-panel",
  ".vk-accordion > summary",
  ".vk-tooltip",
  ".vk-nav a",
  ".vk-nav button",
  ".vk-sidebar a",
  ".vk-sidebar button",
  ".vk-sidebar a svg",
  ".vk-sidebar button svg",
  ".vk-pagination a",
  ".vk-pagination button",
  ".vk-bar",
  ".vk-progress",
  ".vk-enter",
  ".vk-spinner",
  ".vk-modal",
  ".vk-modal-panel",
  ".vk-sheet",
  ".vk-stat",
  ".vk-list-item",
  ".vk-dropdown-trigger",
  ".vk-dropdown-menu",
  ".vk-dropdown-option",
  ".vk-dropdown-chevron",
].join(", ");

const REDUCED_MOTION_PSEUDO_TARGETS = [
  ".vk-switch",
  ".vk-tooltip",
  ".vk-accordion > summary",
  ".vk-progress",
  ".vk-btn--loading",
].join(", ");

function renderEnterCss(enter: MotionProfile["enter"]): string {
  switch (enter) {
    case "none":
      return `:where(.vk-enter) {\n  animation: none;\n}`;
    case "fade":
      return `@keyframes vk-enter-fade {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}\n:where(.vk-enter) {\n  animation: vk-enter-fade var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(min(var(--i, 0), 6) * 40ms);\n}`;
    case "rise":
      return `@keyframes vk-enter-rise {\n  from { opacity: 0; transform: translateY(6px); }\n  to { opacity: 1; transform: translateY(0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-rise var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(min(var(--i, 0), 6) * 40ms);\n}`;
    case "scale-in":
      return `@keyframes vk-enter-scale-in {\n  from { opacity: 0; transform: scale(0.97); }\n  to { opacity: 1; transform: scale(1); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-scale-in var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(min(var(--i, 0), 6) * 40ms);\n}`;
    case "slide":
      return `@keyframes vk-enter-slide {\n  from { opacity: 0; transform: translateX(-6px); }\n  to { opacity: 1; transform: translateX(0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-slide var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(min(var(--i, 0), 6) * 40ms);\n}`;
    case "wipe":
      return `@keyframes vk-enter-wipe {\n  from { opacity: 0; clip-path: inset(0 100% 0 0); }\n  to { opacity: 1; clip-path: inset(0 0 0 0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-wipe var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(min(var(--i, 0), 6) * 40ms);\n}`;
    case "step":
      return `@keyframes vk-enter-step {\n  0% { opacity: 0; transform: translateY(4px); }\n  100% { opacity: 1; transform: translateY(0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-step var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(min(var(--i, 0), 6) * 40ms);\n}`;
  }
}

function renderHoverCss(hover: MotionProfile["hover"]): string {
  switch (hover) {
    case "none":
      return "";
    case "lift-sm":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"]), body:not([data-vk-motion-active="true"]) .vk-card:hover) {
    transform: translateY(-1px);
    box-shadow: var(--vk-dna-shadow-hover);
  }
  :where(body[data-vk-motion-active="true"] .vk-card:hover) {
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "lift-md":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"]), body:not([data-vk-motion-active="true"]) .vk-card:hover) {
    transform: translateY(-2px);
    box-shadow: var(--vk-dna-shadow-hover);
  }
  :where(body[data-vk-motion-active="true"] .vk-card:hover) {
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "sink":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    box-shadow: var(--vk-dna-shadow-press);
  }
}`;
    case "invert":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    background-color: var(--vk-color-text);
    color: var(--vk-color-bg);
    border-color: var(--vk-color-text);
  }
}`;
    case "tint":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"]), .vk-card:hover) {
    background-color: color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface));
    border-color: color-mix(in srgb, var(--vk-color-primary) 35%, var(--vk-color-border));
  }
}`;
    case "underline":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn--ghost:hover:not(:disabled):not([aria-disabled="true"]), .vk-nav a:hover) {
    text-decoration: underline;
    text-underline-offset: 4px;
    color: var(--vk-color-text);
  }
}`;
    case "ring":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"]), .vk-card:hover) {
    border-color: var(--vk-color-accent);
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "border-glow":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"]), .vk-card:hover) {
    border-color: var(--vk-color-accent);
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "offset-pull":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    transform: translate(-2px, -2px);
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "tilt-straight":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-card:hover) {
    transform: rotate(0deg) translateY(-1px);
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "scale-sm":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    transform: scale(1.02);
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
    case "wobble":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    transform: rotate(-1deg) translateY(-1px);
    box-shadow: var(--vk-dna-shadow-hover);
  }
}`;
  }
}

function renderPressCss(press: MotionProfile["press"]): string {
  switch (press) {
    case "none":
      return "";
    case "scale-98":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: scale(0.98);
}`;
    case "scale-97":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: scale(0.97);
}`;
    case "sink-2":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: translateY(2px);
}`;
    case "sink-3":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: translateY(3px);
  box-shadow: var(--vk-dna-shadow-press);
}`;
    case "close-offset":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: translate(2px, 2px);
  box-shadow: var(--vk-dna-shadow-press);
}`;
    case "inset":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: translateY(1px);
  box-shadow: var(--vk-dna-shadow-press);
}`;
    case "invert":
      return `:where(.vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
}`;
  }
}

function renderFocusCss(focus: MotionProfile["focus"]): string {
  switch (focus) {
    case "ring":
      return "";
    case "double-ring":
      return `:where(.vk-btn:focus-visible, .vk-input:focus-visible, .vk-select:focus-visible, .vk-textarea:focus-visible, .vk-chip:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--vk-color-accent) 22%, transparent);
}`;
    case "thick-ring":
      return `:where(.vk-btn:focus-visible, .vk-input:focus-visible, .vk-select:focus-visible, .vk-textarea:focus-visible, .vk-chip:focus-visible, .vk-nav a:focus-visible) {
  outline: 3px solid var(--vk-color-text);
  outline-offset: 2px;
}`;
    case "underline":
      return `:where(.vk-btn:focus-visible, .vk-nav a:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 3px;
  text-decoration: underline;
}`;
    case "bracket":
      return `:where(.vk-btn:focus-visible, .vk-input:focus-visible, .vk-nav a:focus-visible) {
  outline: 2px dashed var(--vk-color-accent);
  outline-offset: 2px;
}`;
  }
}

/**
 * Renders zero-specificity (`:where(...)`) motion, stagger, hover/press/focus DNA,
 * modal entrance, spinner, and `prefers-reduced-motion` rules for a Style Kit motion profile.
 */
export function renderMotionKitCss(
  motion: MotionProfile,
  motionDial?: StyleDial,
): string {
  const blocks: string[] = [renderEnterCss(motion.enter)];

  const hoverCss = renderHoverCss(motion.hover);
  if (hoverCss) blocks.push(hoverCss);

  const pressCss = renderPressCss(motion.press);
  if (pressCss) blocks.push(pressCss);

  const focusCss = renderFocusCss(motion.focus);
  if (focusCss) blocks.push(focusCss);

  blocks.push(`@keyframes vk-modal-in {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}
:where(.vk-modal:target .vk-modal-panel, .vk-modal[data-open="true"] .vk-modal-panel) {
  animation: vk-modal-in var(--vk-dur-base) var(--vk-ease) both;
}`);

  const allowInfiniteSpinner = motion.enter !== "none" && motionDial !== 1;
  if (allowInfiniteSpinner) {
    blocks.push(
      `@keyframes vk-spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}`,
      `:where(.vk-spinner) {
  animation: vk-spin 750ms linear infinite;
}`,
      `:where(.vk-btn--loading)::after {
  content: "";
  width: 14px;
  height: 14px;
  border-radius: 999px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  animation: vk-spin 750ms linear infinite;
}`,
    );
  } else {
    blocks.push(
      `:where(.vk-btn--loading)::after {
  content: "";
  width: 12px;
  height: 12px;
  border-radius: 999px;
  border: 2px solid currentColor;
  border-top-color: transparent;
  opacity: 0.75;
}`,
    );
  }

  blocks.push(`@media (prefers-reduced-motion: reduce) {
  :where(${REDUCED_MOTION_TARGETS}) {
    animation: none;
    transition: none;
  }
  :where(${REDUCED_MOTION_PSEUDO_TARGETS})::before,
  :where(${REDUCED_MOTION_PSEUDO_TARGETS})::after {
    animation: none;
    transition: none;
  }
  :where(.vk-enter, .vk-modal:target .vk-modal-panel, .vk-modal[data-open="true"] .vk-modal-panel, .vk-dropdown[open] > .vk-dropdown-menu) {
    opacity: 1;
    transform: none;
    clip-path: none;
  }
}`);

  return blocks.join("\n");
}
