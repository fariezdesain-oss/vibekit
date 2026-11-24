import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import type {
  MotionProfile,
  SidebarHoverDna,
  SidebarIconMotion,
} from "@/design/styles/kit/types";

export const SIDEBAR_HOVER_DNA_MAP: Record<DesignUiStyleSlug, SidebarHoverDna> = {
  "neo-brutalism": {
    effect: "hard-offset",
    iconMotion: "nudge-right",
    itemRadius: "0px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 22%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "3px 3px 0 var(--vk-color-text)",
    activeStyle: "neubrutal-block",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "3px solid var(--vk-color-text)",
    activeShadow: "3px 3px 0 var(--vk-color-text)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  claymorphism: {
    effect: "clay-puff",
    iconMotion: "scale-sm",
    itemRadius: "16px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 24%, var(--vk-color-border))",
    hoverShadow:
      "0 6px 14px color-mix(in srgb, var(--vk-color-primary) 14%, transparent), inset 0 -3px 6px var(--vk-fx-shadow), inset 0 2px 4px var(--vk-fx-highlight)",
    activeStyle: "clay-primary",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 30%, var(--vk-color-primary))",
    activeShadow:
      "0 8px 18px color-mix(in srgb, var(--vk-color-primary) 24%, transparent), inset 0 -4px 7px color-mix(in srgb, #000000 18%, transparent), inset 0 3px 5px color-mix(in srgb, #ffffff 34%, transparent)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  glassmorphism: {
    effect: "glass-sheen",
    iconMotion: "glow",
    itemRadius: "12px",
    hoverBg: "color-mix(in srgb, var(--vk-color-surface) 88%, var(--vk-color-primary) 12%)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 75%, var(--vk-color-border))",
    hoverShadow: "0 6px 18px color-mix(in srgb, var(--vk-color-text) 10%, transparent)",
    activeStyle: "glass-rim",
    activeBg: "color-mix(in srgb, var(--vk-color-surface) 86%, var(--vk-color-primary) 14%)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 85%, var(--vk-color-primary))",
    activeShadow:
      "inset 0 1px 0 var(--vk-fx-highlight), 0 8px 20px color-mix(in srgb, var(--vk-color-primary) 14%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  "liquid-glass": {
    effect: "tonal-pill",
    iconMotion: "nudge-right",
    itemRadius: "999px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 85%, var(--vk-color-primary))",
    hoverShadow:
      "inset 0 1px 0 var(--vk-fx-highlight), 0 6px 16px color-mix(in srgb, var(--vk-color-text) 10%, transparent)",
    activeStyle: "liquid-capsule",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 15%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1.5px solid color-mix(in srgb, var(--vk-fx-highlight) 70%, var(--vk-color-primary))",
    activeShadow:
      "inset 0 2px 3px var(--vk-fx-highlight), inset 0 -1px 2px var(--vk-fx-shadow), 0 8px 18px color-mix(in srgb, var(--vk-color-primary) 15%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  maximalism: {
    effect: "hard-offset",
    iconMotion: "tilt",
    itemRadius: "14px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 16%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "3px 3px 0 var(--vk-color-accent)",
    activeStyle: "max-double",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "2px solid var(--vk-color-text)",
    activeShadow: "4px 4px 0 var(--vk-color-accent), 6px 6px 0 var(--vk-color-text)",
    activeMark: "diamond",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  neumorphism: {
    effect: "neumorphic-inset",
    iconMotion: "none",
    itemRadius: "14px",
    hoverBg: "var(--vk-color-bg)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "inset 3px 3px 6px var(--vk-fx-shadow), inset -3px -3px 6px var(--vk-fx-highlight)",
    activeStyle: "neumorphic-deep",
    activeBg: "var(--vk-color-bg)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid transparent",
    activeShadow: "inset 4px 4px 8px var(--vk-fx-shadow), inset -4px -4px 8px var(--vk-fx-highlight)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
};

function renderIconHoverRule(iconMotion: SidebarIconMotion): string {
  switch (iconMotion) {
    case "nudge-right":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-primary);
    transform: translateX(2px);
  }`;
    case "scale-sm":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-primary);
    transform: scale(1.08);
  }`;
    case "tilt":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-primary);
    transform: rotate(-4deg) scale(1.05);
  }`;
    case "glow":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-accent);
    transform: scale(1.06);
  }`;
    default:
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-primary);
  }`;
  }
}

function renderActiveStateCss(dna: SidebarHoverDna): string {
  const activeSel =
    ':where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"], .vk-nav a[aria-current="page"], .vk-nav [data-active="true"])';

  const activeDecls: string[] = [
    `background: ${dna.activeBg};`,
    `color: ${dna.activeColor};`,
    `border: ${dna.activeBorder};`,
    `border-radius: ${dna.itemRadius};`,
    "font-weight: 700;",
  ];

  if (dna.activeShadow !== "none") {
    activeDecls.push(`box-shadow: ${dna.activeShadow};`);
  }

  const rules: string[] = [
    `${activeSel} {\n  ${activeDecls.join("\n  ")}\n}`,
  ];

  const iconColor = dna.activeIconColor ?? dna.activeColor;
  rules.push(
    `:where(.vk-sidebar a[aria-current="page"] svg, .vk-sidebar [data-active="true"] svg, .vk-nav a[aria-current="page"] svg, .vk-nav [data-active="true"] svg) {\n  color: ${iconColor};\n}`,
  );

  if (dna.activeMark === "dot") {
    rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "";
  margin-left: auto;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background-color: ${iconColor};
  flex-shrink: 0;
}`);
  } else if (dna.activeMark === "diamond") {
    rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "";
  margin-left: auto;
  width: 8px;
  height: 8px;
  background-color: ${iconColor};
  transform: rotate(45deg);
  flex-shrink: 0;
}`);
  }

  return rules.join("\n");
}

export function renderSidebarHoverKitCss(
  dna: SidebarHoverDna,
  motion: MotionProfile,
): string {
  const hoverDecls: string[] = [
    `background: ${dna.hoverBg};`,
    `color: ${dna.hoverColor};`,
    `border: ${dna.hoverBorder};`,
    `border-radius: ${dna.itemRadius};`,
  ];

  if (dna.hoverShadow !== "none") {
    hoverDecls.push(`box-shadow: ${dna.hoverShadow};`);
  }

  if (dna.effect === "clay-puff") {
    hoverDecls.push("transform: translateY(-1px);");
  } else if (dna.effect === "hard-offset") {
    hoverDecls.push("transform: translate(-2px, -2px);");
  } else if (dna.effect === "tonal-pill") {
    hoverDecls.push("transform: translateX(2px);");
  }

  const hoverCss = `@media (hover: hover) and (pointer: fine) {
  :where(.vk-sidebar a:not([aria-current="page"]):not([data-active="true"]):hover, .vk-sidebar button:not([aria-current="page"]):not([data-active="true"]):hover) {
    transition-duration: ${motion.fastMs}ms;
    ${hoverDecls.join("\n    ")}
  }
${renderIconHoverRule(dna.iconMotion)}
}`;

  const activeCss = renderActiveStateCss(dna);

  return `${hoverCss}\n${activeCss}`;
}
