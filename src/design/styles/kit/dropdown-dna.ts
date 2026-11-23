import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import type {
  DropdownDna,
  DropdownMenuStyle,
  DropdownOpenMotion,
  DropdownOptionHover,
  DropdownSelectedMark,
  MotionProfile,
} from "@/design/styles/kit/types";

/**
 * Per-style dropdown DNA covering all 37 UI/UX styles so every dropdown menu,
 * hover treatment, active indicator, and open animation matches its style's
 * material, geometry, and motion language without falling back to flat OS popups.
 */
export const DROPDOWN_DNA_MAP: Record<DesignUiStyleSlug, DropdownDna> = {
  // A. Clean & Modern
  minimalism: {
    menuStyle: "elevated",
    optionHover: "tint",
    selectedMark: "bar-left",
    openMotion: "fade",
    menuRadius: "6px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 8px 24px color-mix(in srgb, var(--vk-color-text) 7%, transparent)",
    optionRadius: "4px",
  },
  "flat-design": {
    menuStyle: "flat-block",
    optionHover: "tint",
    selectedMark: "pill-fill",
    openMotion: "none",
    menuRadius: "4px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-primary)",
    menuShadow: "none",
    optionRadius: "2px",
  },
  "flat-2-0": {
    menuStyle: "elevated",
    optionHover: "pill-tonal",
    selectedMark: "check",
    openMotion: "drop-sm",
    menuRadius: "8px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 6px 16px color-mix(in srgb, var(--vk-color-text) 10%, transparent)",
    optionRadius: "6px",
  },
  "swiss-typographic": {
    menuStyle: "ruled-editorial",
    optionHover: "underline",
    selectedMark: "bar-left",
    openMotion: "fade",
    menuRadius: "0px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-text)",
    menuShadow: "0 4px 12px color-mix(in srgb, var(--vk-color-text) 8%, transparent)",
    optionRadius: "0px",
  },

  // B. Tactile & Dimensional
  skeuomorphism: {
    menuStyle: "bevel",
    optionHover: "inset-soft",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "10px",
    menuBg: "linear-gradient(180deg, var(--vk-color-surface) 0%, var(--vk-color-surface-alt) 100%)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-text) 24%, var(--vk-color-border))",
    menuShadow:
      "inset 0 1px 0 var(--vk-fx-highlight), 0 10px 24px color-mix(in srgb, var(--vk-color-text) 18%, transparent)",
    optionRadius: "6px",
  },
  neumorphism: {
    menuStyle: "neumorphic",
    optionHover: "inset-soft",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "16px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid transparent",
    menuShadow: "8px 8px 18px var(--vk-fx-shadow), -6px -6px 16px var(--vk-fx-highlight)",
    optionRadius: "12px",
  },
  claymorphism: {
    menuStyle: "clay-pill",
    optionHover: "pill-tonal",
    selectedMark: "pill-fill",
    openMotion: "spring-pop",
    menuRadius: "22px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 18%, var(--vk-color-border))",
    menuShadow:
      "0 14px 28px color-mix(in srgb, var(--vk-color-primary) 16%, transparent), inset 0 -4px 8px var(--vk-fx-shadow), inset 0 3px 6px var(--vk-fx-highlight)",
    optionRadius: "14px",
  },

  // C. Translucent & Fluid
  glassmorphism: {
    menuStyle: "glass-pane",
    optionHover: "glow-edge",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "14px",
    menuBg: "color-mix(in srgb, var(--vk-color-surface) 82%, transparent)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 70%, var(--vk-color-border))",
    menuShadow: "0 14px 32px color-mix(in srgb, var(--vk-color-text) 14%, transparent)",
    optionRadius: "10px",
  },
  "liquid-glass": {
    menuStyle: "glass-pane",
    optionHover: "pill-tonal",
    selectedMark: "check",
    openMotion: "spring-pop",
    menuRadius: "20px",
    menuBg: "color-mix(in srgb, var(--vk-color-surface) 84%, transparent)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 85%, var(--vk-color-primary))",
    menuShadow:
      "0 16px 36px color-mix(in srgb, var(--vk-color-text) 16%, transparent), inset 0 1px 0 var(--vk-fx-highlight)",
    optionRadius: "999px",
  },
  "aurora-mesh-gradient": {
    menuStyle: "tonal-sheet",
    optionHover: "tint",
    selectedMark: "check",
    openMotion: "drop-sm",
    menuRadius: "14px",
    menuBg: "color-mix(in srgb, var(--vk-color-primary) 4%, var(--vk-color-surface))",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-accent) 32%, var(--vk-color-border))",
    menuShadow: "0 12px 28px color-mix(in srgb, var(--vk-color-primary) 14%, transparent)",
    optionRadius: "10px",
  },

  // D. Expressive & Bold
  brutalism: {
    menuStyle: "hard-offset",
    optionHover: "invert",
    selectedMark: "invert-row",
    openMotion: "none",
    menuRadius: "0px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-text)",
    menuShadow: "4px 4px 0 var(--vk-color-text)",
    optionRadius: "0px",
  },
  neubrutalism: {
    menuStyle: "hard-offset",
    optionHover: "left-accent",
    selectedMark: "pill-fill",
    openMotion: "drop-sm",
    menuRadius: "6px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2.5px solid var(--vk-color-text)",
    menuShadow: "4px 4px 0 var(--vk-color-text)",
    optionRadius: "4px",
  },
  maximalism: {
    menuStyle: "bevel",
    optionHover: "glow-edge",
    selectedMark: "diamond",
    openMotion: "spring-pop",
    menuRadius: "12px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "3px double var(--vk-color-primary)",
    menuShadow: "4px 4px 0 var(--vk-color-accent), 8px 8px 0 color-mix(in srgb, var(--vk-color-primary) 28%, transparent)",
    optionRadius: "8px",
  },
  manga: {
    menuStyle: "manga-panel",
    optionHover: "ink-slash",
    selectedMark: "star-ink",
    openMotion: "clip-unfold",
    menuRadius: "2px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2.5px solid var(--vk-color-text)",
    menuShadow: "5px 5px 0 var(--vk-color-text)",
    optionRadius: "2px",
  },

  // E. Retro & Futuristic
  "retro-y2k": {
    menuStyle: "bevel",
    optionHover: "pill-tonal",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "12px",
    menuBg: "linear-gradient(180deg, var(--vk-color-surface-alt) 0%, var(--vk-color-surface) 38%)",
    menuBorder: "2px solid color-mix(in srgb, var(--vk-color-primary) 45%, var(--vk-color-border))",
    menuShadow:
      "inset 0 2px 0 var(--vk-fx-highlight), 0 8px 20px color-mix(in srgb, var(--vk-color-primary) 18%, transparent)",
    optionRadius: "999px",
  },
  "cyberpunk-scifi": {
    menuStyle: "hud-cut",
    optionHover: "glow-edge",
    selectedMark: "bracket",
    openMotion: "clip-unfold",
    menuRadius: "2px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-accent)",
    menuShadow: "0 0 18px color-mix(in srgb, var(--vk-color-accent) 26%, transparent)",
    optionRadius: "2px",
  },
  "vaporwave-synthwave": {
    menuStyle: "tonal-sheet",
    optionHover: "glow-edge",
    selectedMark: "diamond",
    openMotion: "drop-sm",
    menuRadius: "6px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1.5px solid color-mix(in srgb, var(--vk-color-accent) 65%, var(--vk-color-border))",
    menuShadow: "0 8px 24px color-mix(in srgb, var(--vk-color-accent) 24%, transparent)",
    optionRadius: "4px",
  },
  "pixel-art-8bit": {
    menuStyle: "pixel-box",
    optionHover: "step-shift",
    selectedMark: "prompt-gt",
    openMotion: "step-open",
    menuRadius: "0px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-text)",
    menuShadow: "3px 3px 0 var(--vk-color-text)",
    optionRadius: "0px",
  },
  terminal: {
    menuStyle: "terminal-list",
    optionHover: "invert",
    selectedMark: "prompt-gt",
    openMotion: "none",
    menuRadius: "2px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-accent)",
    menuShadow: "0 6px 16px color-mix(in srgb, #000000 45%, transparent)",
    optionRadius: "0px",
  },

  // F. Layout & Systems
  bauhaus: {
    menuStyle: "hard-offset",
    optionHover: "left-accent",
    selectedMark: "dot",
    openMotion: "clip-unfold",
    menuRadius: "2px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-text)",
    menuShadow: "4px 4px 0 var(--vk-color-primary)",
    optionRadius: "0px",
  },
  "bento-grid": {
    menuStyle: "elevated",
    optionHover: "pill-tonal",
    selectedMark: "check",
    openMotion: "drop-sm",
    menuRadius: "16px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 10px 26px color-mix(in srgb, var(--vk-color-text) 10%, transparent)",
    optionRadius: "10px",
  },
  "material-design": {
    menuStyle: "tonal-sheet",
    optionHover: "tint",
    selectedMark: "check",
    openMotion: "drop-sm",
    menuRadius: "12px",
    menuBg: "var(--vk-color-surface-alt)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 70%, transparent)",
    menuShadow: "0 8px 20px color-mix(in srgb, var(--vk-color-text) 14%, transparent)",
    optionRadius: "8px",
  },
  "material-you": {
    menuStyle: "tonal-sheet",
    optionHover: "pill-tonal",
    selectedMark: "pill-fill",
    openMotion: "spring-pop",
    menuRadius: "20px",
    menuBg: "color-mix(in srgb, var(--vk-color-primary) 7%, var(--vk-color-surface))",
    menuBorder: "1px solid transparent",
    menuShadow: "0 10px 24px color-mix(in srgb, var(--vk-color-primary) 12%, transparent)",
    optionRadius: "999px",
  },
  "fluent-design": {
    menuStyle: "elevated",
    optionHover: "left-accent",
    selectedMark: "bar-left",
    openMotion: "drop-sm",
    menuRadius: "8px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 90%, var(--vk-color-text))",
    menuShadow: "0 10px 28px color-mix(in srgb, var(--vk-color-text) 12%, transparent)",
    optionRadius: "4px",
  },
  "spatial-ui": {
    menuStyle: "glass-pane",
    optionHover: "pill-tonal",
    selectedMark: "dot",
    openMotion: "spring-pop",
    menuRadius: "22px",
    menuBg: "color-mix(in srgb, var(--vk-color-surface) 84%, transparent)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 85%, var(--vk-color-border))",
    menuShadow:
      "0 18px 40px color-mix(in srgb, var(--vk-color-text) 18%, transparent), inset 0 1px 0 var(--vk-fx-highlight)",
    optionRadius: "999px",
  },

  // G. Typographic & Editorial
  "editorial-magazine": {
    menuStyle: "ruled-editorial",
    optionHover: "underline",
    selectedMark: "underline-bold",
    openMotion: "fade",
    menuRadius: "2px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 8px 22px color-mix(in srgb, var(--vk-color-text) 7%, transparent)",
    optionRadius: "0px",
  },
  "kinetic-typography": {
    menuStyle: "ruled-editorial",
    optionHover: "left-accent",
    selectedMark: "bar-left",
    openMotion: "slide-left",
    menuRadius: "4px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-text)",
    menuShadow: "0 8px 20px color-mix(in srgb, var(--vk-color-text) 12%, transparent)",
    optionRadius: "2px",
  },

  // H. Tone & Contrast
  "dark-mode": {
    menuStyle: "tonal-sheet",
    optionHover: "tint",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "10px",
    menuBg: "var(--vk-color-surface-alt)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 12px 30px color-mix(in srgb, #000000 50%, transparent)",
    optionRadius: "6px",
  },
  monochromatic: {
    menuStyle: "tonal-sheet",
    optionHover: "tint",
    selectedMark: "pill-fill",
    openMotion: "fade",
    menuRadius: "8px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 8px 20px color-mix(in srgb, var(--vk-color-text) 10%, transparent)",
    optionRadius: "6px",
  },
  "high-contrast": {
    menuStyle: "hard-offset",
    optionHover: "invert",
    selectedMark: "invert-row",
    openMotion: "none",
    menuRadius: "4px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2.5px solid var(--vk-color-text)",
    menuShadow: "0 6px 14px color-mix(in srgb, var(--vk-color-text) 20%, transparent)",
    optionRadius: "2px",
  },

  // I. Craft & Organic
  "organic-hand-drawn": {
    menuStyle: "sketch-paper",
    optionHover: "underline",
    selectedMark: "check",
    openMotion: "drop-sm",
    menuRadius: "14px 6px 12px 8px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-text)",
    menuShadow: "3px 4px 0 color-mix(in srgb, var(--vk-color-text) 22%, transparent)",
    optionRadius: "10px 4px 8px 5px",
  },
  "corporate-memphis": {
    menuStyle: "clay-pill",
    optionHover: "pill-tonal",
    selectedMark: "pill-fill",
    openMotion: "spring-pop",
    menuRadius: "16px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1.5px solid color-mix(in srgb, var(--vk-color-primary) 35%, var(--vk-color-border))",
    menuShadow: "4px 5px 0 color-mix(in srgb, var(--vk-color-accent) 28%, transparent)",
    optionRadius: "12px",
  },
  "isometric-3d": {
    menuStyle: "hard-offset",
    optionHover: "step-shift",
    selectedMark: "diamond",
    openMotion: "drop-sm",
    menuRadius: "6px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1.5px solid var(--vk-color-border)",
    menuShadow: "4px 5px 0 color-mix(in srgb, var(--vk-color-primary) 45%, var(--vk-color-border))",
    optionRadius: "4px",
  },
  "collage-scrapbook": {
    menuStyle: "sketch-paper",
    optionHover: "tint",
    selectedMark: "check",
    openMotion: "drop-sm",
    menuRadius: "4px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1.5px dashed var(--vk-color-text)",
    menuShadow: "4px 4px 0 color-mix(in srgb, var(--vk-color-text) 16%, transparent)",
    optionRadius: "3px",
  },

  // J. Motion & Narrative
  scrollytelling: {
    menuStyle: "ruled-editorial",
    optionHover: "left-accent",
    selectedMark: "bar-left",
    openMotion: "fade",
    menuRadius: "10px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid var(--vk-color-border)",
    menuShadow: "0 12px 28px color-mix(in srgb, var(--vk-color-text) 9%, transparent)",
    optionRadius: "6px",
  },
  "gamified-ui": {
    menuStyle: "bevel",
    optionHover: "pill-tonal",
    selectedMark: "pill-fill",
    openMotion: "spring-pop",
    menuRadius: "14px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "2px solid var(--vk-color-primary)",
    menuShadow: "0 4px 0 color-mix(in srgb, var(--vk-color-primary) 55%, var(--vk-color-text))",
    optionRadius: "10px",
  },
  "generative-ai-adaptive": {
    menuStyle: "tonal-sheet",
    optionHover: "glow-edge",
    selectedMark: "dot",
    openMotion: "drop-sm",
    menuRadius: "14px",
    menuBg: "var(--vk-color-surface)",
    menuBorder: "1px solid color-mix(in srgb, var(--vk-color-accent) 42%, var(--vk-color-border))",
    menuShadow: "0 12px 28px color-mix(in srgb, var(--vk-color-accent) 16%, transparent)",
    optionRadius: "10px",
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
    case "clip-unfold":
      return `@keyframes vk-dd-unfold {
  from { opacity: 0; clip-path: inset(0 0 100% 0); }
  to { opacity: 1; clip-path: inset(0 0 0 0); }
}
:where(.vk-dropdown[open] > .vk-dropdown-menu) {
  animation: vk-dd-unfold ${dur} var(--vk-ease) both;
}`;
    case "step-open":
      return `@keyframes vk-dd-step {
  0% { opacity: 0; transform: translateY(-4px); }
  100% { opacity: 1; transform: translateY(0); }
}
:where(.vk-dropdown[open] > .vk-dropdown-menu) {
  animation: vk-dd-step ${dur} steps(4, end) both;
}`;
    case "slide-left":
      return `@keyframes vk-dd-slide {
  from { opacity: 0; transform: translateX(-8px); }
  to { opacity: 1; transform: translateX(0); }
}
:where(.vk-dropdown[open] > .vk-dropdown-menu) {
  animation: vk-dd-slide ${dur} var(--vk-ease) both;
}`;
  }
}

function renderMenuStyleCss(
  menuStyle: DropdownMenuStyle,
  slug: DesignUiStyleSlug,
): string {
  const rules: string[] = [];

  switch (menuStyle) {
    case "flat-block":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 4px;
  gap: 2px;
}
:where(.vk-dropdown[open] > .vk-dropdown-trigger) {
  border-color: var(--vk-color-primary);
}`);
      break;
    case "ruled-editorial":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 0;
  gap: 0;
  border-top: 2px solid var(--vk-color-text);
}
:where(.vk-dropdown-option + .vk-dropdown-option) {
  border-top: 1px solid var(--vk-color-border);
}`);
      break;
    case "neumorphic":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 8px;
  gap: 6px;
}
:where(.vk-dropdown-option[aria-selected="true"]) {
  box-shadow: inset 3px 3px 6px var(--vk-fx-shadow), inset -3px -3px 6px var(--vk-fx-highlight);
}`);
      break;
    case "clay-pill":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 8px;
  gap: 6px;
}`);
      break;
    case "glass-pane":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 6px;
  gap: 4px;
}`);
      break;
    case "hard-offset":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 4px;
  gap: 2px;
}
:where(.vk-dropdown[open] > .vk-dropdown-trigger) {
  border-color: var(--vk-color-text);
}`);
      break;
    case "hud-cut":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 6px;
  gap: 4px;
  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px));
}`);
      break;
    case "pixel-box":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 4px;
  gap: 2px;
  font-family: var(--vk-font-mono);
}`);
      break;
    case "terminal-list":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 4px;
  gap: 0;
  font-family: var(--vk-font-mono);
}
:where(.vk-dropdown-option + .vk-dropdown-option) {
  border-top: 1px dotted var(--vk-color-border);
}`);
      break;
    case "manga-panel":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 5px;
  gap: 3px;
}
:where(.vk-dropdown-option) {
  font-weight: 700;
}`);
      break;
    case "sketch-paper":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 6px;
  gap: 4px;
}`);
      break;
    case "bevel":
    case "tonal-sheet":
    case "elevated":
      rules.push(`:where(.vk-dropdown-menu) {
  padding: 6px;
  gap: 3px;
}`);
      break;
  }

  // Targeted structural signature tells for specific styles
  if (slug === "bauhaus") {
    rules.push(`:where(.vk-dropdown-menu) {
  border-left: 6px solid var(--vk-color-primary);
}`);
  } else if (slug === "aurora-mesh-gradient" || slug === "vaporwave-synthwave") {
    rules.push(`:where(.vk-dropdown-menu) {
  border-top: 3px solid var(--vk-color-accent);
}`);
  } else if (slug === "gamified-ui") {
    rules.push(`:where(.vk-dropdown-menu) {
  border-bottom-width: 3px;
}`);
  } else if (slug === "kinetic-typography") {
    rules.push(`:where(.vk-dropdown-menu) {
  border-left: 4px solid var(--vk-color-primary);
}`);
  } else if (slug === "isometric-3d") {
    rules.push(`:where(.vk-dropdown-menu) {
  border-right-width: 3px;
  border-bottom-width: 3px;
}`);
  }

  return rules.join("\n");
}

function renderOptionHoverCss(optionHover: DropdownOptionHover): string {
  switch (optionHover) {
    case "tint":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface));
    color: var(--vk-color-text);
  }
}`;
    case "invert":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover) {
    background-color: var(--vk-color-text);
    color: var(--vk-color-bg);
  }
}`;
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
    background-color: color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface));
    border-left: 3px solid var(--vk-color-primary);
    color: var(--vk-color-text);
  }
}`;
    case "underline":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover) {
    background-color: color-mix(in srgb, var(--vk-color-text) 5%, var(--vk-color-surface));
    text-decoration: underline;
    text-underline-offset: 4px;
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
    case "step-shift":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface));
    transform: translateX(4px);
    color: var(--vk-color-text);
  }
}`;
    case "bracket-prefix":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover:not([aria-selected="true"])) {
    background-color: color-mix(in srgb, var(--vk-color-accent) 12%, var(--vk-color-surface));
    color: var(--vk-color-text);
  }
}`;
    case "ink-slash":
      return `@media (hover: hover) and (pointer: fine) {
  :where(.vk-dropdown-option:hover) {
    background-color: var(--vk-color-text);
    color: var(--vk-color-bg);
    transform: translateX(3px);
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
    case "bar-left":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface));
  border-left: 3px solid var(--vk-color-primary);
  color: var(--vk-color-text);
  font-weight: 600;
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
    case "invert-row":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
  font-weight: 700;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "";
  display: block;
  width: 8px;
  height: 8px;
  background-color: var(--vk-color-bg);
}`;
    case "bracket":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-accent) 16%, var(--vk-color-surface));
  border-color: var(--vk-color-accent);
  color: var(--vk-color-text);
  font-weight: 600;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "[OK]";
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  letter-spacing: 0.04em;
  color: var(--vk-color-accent);
}`;
    case "prompt-gt":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
  font-weight: 700;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-option-label)::before {
  content: "> ";
}`;
    case "diamond":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-weight: 600;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "";
  display: block;
  width: 8px;
  height: 8px;
  background-color: var(--vk-color-primary);
  transform: rotate(45deg);
}`;
    case "star-ink":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
  font-weight: 700;
}
:where(.vk-dropdown-option[aria-selected="true"] .vk-dropdown-mark)::before {
  content: "//";
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
}`;
    case "underline-bold":
      return `:where(.vk-dropdown-option[aria-selected="true"]) {
  background-color: color-mix(in srgb, var(--vk-color-text) 5%, var(--vk-color-surface));
  color: var(--vk-color-text);
  font-weight: 700;
  text-decoration: underline;
  text-decoration-thickness: 2px;
  text-underline-offset: 4px;
}`;
  }
}

/**
 * Renders zero-specificity (`:where(...)`) style-specific dropdown CSS for a
 * single UI/UX style so every dropdown popup, hover effect, selected mark, and
 * open motion reflects its Style DNA.
 */
export function renderDropdownKitCss(
  dropdown: DropdownDna,
  motion: MotionProfile,
  slug: DesignUiStyleSlug,
): string {
  return [
    renderOpenMotionCss(dropdown.openMotion, motion),
    renderMenuStyleCss(dropdown.menuStyle, slug),
    renderOptionHoverCss(dropdown.optionHover),
    renderSelectedMarkCss(dropdown.selectedMark),
  ]
    .filter(Boolean)
    .join("\n");
}
