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
  ".vk-pagination a",
  ".vk-pagination button",
  ".vk-bar",
  ".vk-progress",
  ".vk-enter",
  ".vk-spinner",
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
      return `@keyframes vk-enter-fade {\n  from { opacity: 0; }\n  to { opacity: 1; }\n}\n:where(.vk-enter) {\n  animation: vk-enter-fade var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(var(--i, 0) * 40ms);\n}`;
    case "rise":
      return `@keyframes vk-enter-rise {\n  from { opacity: 0; transform: translateY(10px); }\n  to { opacity: 1; transform: translateY(0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-rise var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(var(--i, 0) * 40ms);\n}`;
    case "pop":
      return `@keyframes vk-enter-pop {\n  from { opacity: 0; transform: scale(0.96); }\n  to { opacity: 1; transform: scale(1); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-pop var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(var(--i, 0) * 40ms);\n}`;
    case "slide":
      return `@keyframes vk-enter-slide {\n  from { opacity: 0; transform: translateX(-10px); }\n  to { opacity: 1; transform: translateX(0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-slide var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(var(--i, 0) * 40ms);\n}`;
    case "step":
      return `@keyframes vk-enter-step {\n  0% { opacity: 0; transform: translateY(6px); }\n  100% { opacity: 1; transform: translateY(0); }\n}\n:where(.vk-enter) {\n  animation: vk-enter-step var(--vk-dur-base) var(--vk-ease) both;\n  animation-delay: calc(var(--i, 0) * 40ms);\n}`;
  }
}

/**
 * Renders zero-specificity (`:where(...)`) motion, stagger, spinner, and
 * `prefers-reduced-motion` rules for a Style Kit motion profile.
 */
export function renderMotionKitCss(
  motion: MotionProfile,
  motionDial?: StyleDial,
): string {
  const blocks: string[] = [renderEnterCss(motion.enter)];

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
  :where(.vk-enter) {
    opacity: 1;
    transform: none;
  }
}`);

  return blocks.join("\n");
}
