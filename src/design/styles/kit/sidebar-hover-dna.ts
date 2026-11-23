import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import type {
  MotionProfile,
  SidebarHoverDna,
  SidebarIconMotion,
} from "@/design/styles/kit/types";

/**
 * Per-style sidebar & navigation interaction DNA covering all 37 UI/UX styles:
 * defines both mouse-hover responses and persistent active/selected states
 * (`aria-current="page"`, `data-active="true"`) so selected items reflect each
 * style's material, border, depth, and indicator rather than looking flat.
 */
export const SIDEBAR_HOVER_DNA_MAP: Record<DesignUiStyleSlug, SidebarHoverDna> = {
  // A. Clean & Modern
  minimalism: {
    effect: "bar-left",
    iconMotion: "none",
    itemRadius: "6px",
    hoverBg: "color-mix(in srgb, var(--vk-color-text) 5%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "bar-left",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 7%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 70%, transparent)",
    activeShadow: "0 1px 4px color-mix(in srgb, var(--vk-color-text) 6%, transparent)",
    activeMark: "bar-left",
    activeIconColor: "var(--vk-color-primary)",
  },
  "flat-design": {
    effect: "flat-block",
    iconMotion: "none",
    itemRadius: "4px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "2px solid var(--vk-color-primary)",
    hoverShadow: "none",
    activeStyle: "flat-solid",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "2px solid var(--vk-color-primary)",
    activeShadow: "none",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  "flat-2-0": {
    effect: "tint-slide",
    iconMotion: "nudge-right",
    itemRadius: "8px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 24%, var(--vk-color-border))",
    hoverShadow: "0 2px 8px color-mix(in srgb, var(--vk-color-text) 8%, transparent)",
    activeStyle: "elevated-pill",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 35%, var(--vk-color-border))",
    activeShadow: "0 3px 10px color-mix(in srgb, var(--vk-color-text) 10%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  "swiss-typographic": {
    effect: "underline-editorial",
    iconMotion: "none",
    itemRadius: "0px",
    hoverBg: "color-mix(in srgb, var(--vk-color-text) 6%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "swiss-rule",
    activeBg: "color-mix(in srgb, var(--vk-color-text) 7%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid var(--vk-color-border)",
    activeShadow: "0 2px 0 var(--vk-color-text)",
    activeMark: "bar-left",
    activeIconColor: "var(--vk-color-primary)",
  },

  // B. Tactile & Dimensional
  skeuomorphism: {
    effect: "bevel-press",
    iconMotion: "scale-sm",
    itemRadius: "8px",
    hoverBg: "linear-gradient(180deg, var(--vk-color-surface) 0%, var(--vk-color-surface-alt) 100%)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-text) 20%, var(--vk-color-border))",
    hoverShadow:
      "inset 0 1px 0 var(--vk-fx-highlight), 0 3px 8px color-mix(in srgb, var(--vk-color-text) 14%, transparent)",
    activeStyle: "bevel-recess",
    activeBg: "linear-gradient(180deg, var(--vk-color-surface-alt) 0%, var(--vk-color-surface) 100%)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-text) 28%, var(--vk-color-border))",
    activeShadow:
      "inset 0 2px 5px var(--vk-fx-shadow), inset 0 -1px 0 var(--vk-fx-highlight)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  neumorphism: {
    effect: "neumorphic-inset",
    iconMotion: "none",
    itemRadius: "12px",
    hoverBg: "var(--vk-color-surface)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "inset 3px 3px 6px var(--vk-fx-shadow), inset -3px -3px 6px var(--vk-fx-highlight)",
    activeStyle: "neumorphic-deep",
    activeBg: "var(--vk-color-surface)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid transparent",
    activeShadow: "inset 4px 4px 8px var(--vk-fx-shadow), inset -4px -4px 8px var(--vk-fx-highlight)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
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

  // C. Translucent & Fluid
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
  "aurora-mesh-gradient": {
    effect: "bar-left",
    iconMotion: "glow",
    itemRadius: "12px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 10%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-accent) 30%, transparent)",
    hoverShadow: "0 4px 14px color-mix(in srgb, var(--vk-color-primary) 10%, transparent)",
    activeStyle: "aurora-band",
    activeBg: "color-mix(in srgb, var(--vk-color-accent) 14%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-accent) 45%, var(--vk-color-border))",
    activeShadow: "0 6px 18px color-mix(in srgb, var(--vk-color-accent) 18%, transparent)",
    activeMark: "bar-left",
    activeIconColor: "var(--vk-color-accent)",
  },

  // D. Expressive & Bold
  brutalism: {
    effect: "invert-snap",
    iconMotion: "invert",
    itemRadius: "0px",
    hoverBg: "var(--vk-color-text)",
    hoverColor: "var(--vk-color-bg)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "none",
    activeStyle: "brutal-invert",
    activeBg: "var(--vk-color-text)",
    activeColor: "var(--vk-color-bg)",
    activeBorder: "2px solid var(--vk-color-text)",
    activeShadow: "3px 3px 0 var(--vk-color-primary)",
    activeMark: "square",
    activeIconColor: "var(--vk-color-bg)",
  },
  neubrutalism: {
    effect: "hard-offset",
    iconMotion: "nudge-right",
    itemRadius: "6px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 18%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "3px 3px 0 var(--vk-color-text)",
    activeStyle: "neubrutal-block",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "2.5px solid var(--vk-color-text)",
    activeShadow: "3px 3px 0 var(--vk-color-text)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  maximalism: {
    effect: "hard-offset",
    iconMotion: "tilt",
    itemRadius: "10px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "3px double var(--vk-color-primary)",
    hoverShadow: "3px 3px 0 var(--vk-color-accent)",
    activeStyle: "max-double",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "3px double var(--vk-color-primary-contrast)",
    activeShadow: "4px 4px 0 var(--vk-color-accent)",
    activeMark: "diamond",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  manga: {
    effect: "hard-offset",
    iconMotion: "invert",
    itemRadius: "2px",
    hoverBg: "var(--vk-color-text)",
    hoverColor: "var(--vk-color-bg)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "4px 4px 0 var(--vk-color-primary)",
    activeStyle: "manga-ink",
    activeBg: "var(--vk-color-text)",
    activeColor: "var(--vk-color-bg)",
    activeBorder: "2.5px solid var(--vk-color-text)",
    activeShadow: "4px 4px 0 var(--vk-color-primary)",
    activeMark: "slash",
    activeIconColor: "var(--vk-color-bg)",
  },

  // E. Retro & Futuristic
  "retro-y2k": {
    effect: "bevel-press",
    iconMotion: "scale-sm",
    itemRadius: "999px",
    hoverBg: "linear-gradient(180deg, var(--vk-color-surface-alt) 0%, var(--vk-color-surface) 60%)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1.5px solid color-mix(in srgb, var(--vk-color-primary) 50%, var(--vk-color-border))",
    hoverShadow:
      "inset 0 2px 0 var(--vk-fx-highlight), 0 4px 12px color-mix(in srgb, var(--vk-color-primary) 16%, transparent)",
    activeStyle: "y2k-chrome",
    activeBg: "linear-gradient(180deg, var(--vk-color-surface) 0%, var(--vk-color-surface-alt) 100%)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "2px solid var(--vk-color-primary)",
    activeShadow:
      "inset 0 2px 0 var(--vk-fx-highlight), inset 0 -2px 4px var(--vk-fx-shadow), 0 4px 12px color-mix(in srgb, var(--vk-color-primary) 22%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  "cyberpunk-scifi": {
    effect: "glow-bracket",
    iconMotion: "glow",
    itemRadius: "2px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid var(--vk-color-accent)",
    hoverShadow: "0 0 14px color-mix(in srgb, var(--vk-color-accent) 26%, transparent)",
    activeStyle: "cyber-hud",
    activeBg: "color-mix(in srgb, var(--vk-color-accent) 18%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1.5px solid var(--vk-color-accent)",
    activeShadow: "0 0 16px color-mix(in srgb, var(--vk-color-accent) 30%, transparent)",
    activeMark: "hud-on",
    activeIconColor: "var(--vk-color-accent)",
  },
  "vaporwave-synthwave": {
    effect: "glow-bracket",
    iconMotion: "glow",
    itemRadius: "4px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-accent) 70%, var(--vk-color-border))",
    hoverShadow: "0 4px 14px color-mix(in srgb, var(--vk-color-accent) 22%, transparent)",
    activeStyle: "vapor-neon",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 18%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1.5px solid var(--vk-color-accent)",
    activeShadow: "0 4px 16px color-mix(in srgb, var(--vk-color-accent) 28%, transparent)",
    activeMark: "diamond",
    activeIconColor: "var(--vk-color-accent)",
  },
  "pixel-art-8bit": {
    effect: "pixel-step",
    iconMotion: "step",
    itemRadius: "0px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "3px 3px 0 var(--vk-color-text)",
    activeStyle: "pixel-block",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "2px solid var(--vk-color-text)",
    activeShadow: "3px 3px 0 var(--vk-color-text)",
    activeMark: "arrow-gt",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  terminal: {
    effect: "invert-snap",
    iconMotion: "invert",
    itemRadius: "2px",
    hoverBg: "var(--vk-color-text)",
    hoverColor: "var(--vk-color-bg)",
    hoverBorder: "1px solid var(--vk-color-accent)",
    hoverShadow: "none",
    activeStyle: "terminal-cli",
    activeBg: "var(--vk-color-text)",
    activeColor: "var(--vk-color-bg)",
    activeBorder: "1px solid var(--vk-color-accent)",
    activeShadow: "inset 4px 0 0 var(--vk-color-accent)",
    activeMark: "prompt-gt-left",
    activeIconColor: "var(--vk-color-bg)",
  },

  // F. Layout & Systems
  bauhaus: {
    effect: "bar-left",
    iconMotion: "scale-sm",
    itemRadius: "2px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1.5px solid var(--vk-color-text)",
    hoverShadow: "none",
    activeStyle: "bauhaus-bar",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "2px solid var(--vk-color-text)",
    activeShadow: "3px 3px 0 var(--vk-color-accent)",
    activeMark: "bar-left",
    activeIconColor: "var(--vk-color-primary)",
  },
  "bento-grid": {
    effect: "tint-slide",
    iconMotion: "nudge-right",
    itemRadius: "12px",
    hoverBg: "var(--vk-color-surface-alt)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid var(--vk-color-border)",
    hoverShadow: "0 4px 12px color-mix(in srgb, var(--vk-color-text) 8%, transparent)",
    activeStyle: "bento-tile",
    activeBg: "var(--vk-color-surface)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1.5px solid var(--vk-color-primary)",
    activeShadow: "0 4px 14px color-mix(in srgb, var(--vk-color-primary) 14%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  "material-design": {
    effect: "tonal-pill",
    iconMotion: "none",
    itemRadius: "12px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 9%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "m3-tonal",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 16%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 26%, transparent)",
    activeShadow: "0 2px 6px color-mix(in srgb, var(--vk-color-primary) 12%, transparent)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary)",
  },
  "material-you": {
    effect: "tonal-pill",
    iconMotion: "scale-sm",
    itemRadius: "999px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "you-pill",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "1px solid transparent",
    activeShadow: "0 4px 12px color-mix(in srgb, var(--vk-color-primary) 22%, transparent)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  "fluent-design": {
    effect: "bar-left",
    iconMotion: "none",
    itemRadius: "6px",
    hoverBg: "color-mix(in srgb, var(--vk-color-text) 6%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 80%, transparent)",
    hoverShadow: "0 1px 4px color-mix(in srgb, var(--vk-color-text) 6%, transparent)",
    activeStyle: "fluent-bar",
    activeBg: "color-mix(in srgb, var(--vk-color-text) 6%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-border) 90%, transparent)",
    activeShadow: "0 2px 6px color-mix(in srgb, var(--vk-color-text) 8%, transparent)",
    activeMark: "bar-left",
    activeIconColor: "var(--vk-color-primary)",
  },
  "spatial-ui": {
    effect: "glass-sheen",
    iconMotion: "scale-sm",
    itemRadius: "999px",
    hoverBg: "color-mix(in srgb, var(--vk-color-surface) 90%, var(--vk-color-primary) 10%)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 85%, var(--vk-color-border))",
    hoverShadow:
      "inset 0 1px 0 var(--vk-fx-highlight), 0 8px 20px color-mix(in srgb, var(--vk-color-text) 14%, transparent)",
    activeStyle: "spatial-float",
    activeBg: "color-mix(in srgb, var(--vk-color-surface) 88%, var(--vk-color-primary) 12%)",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-fx-highlight) 90%, var(--vk-color-primary))",
    activeShadow:
      "inset 0 1px 0 var(--vk-fx-highlight), 0 10px 24px color-mix(in srgb, var(--vk-color-text) 16%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },

  // G. Typographic & Editorial
  "editorial-magazine": {
    effect: "underline-editorial",
    iconMotion: "none",
    itemRadius: "2px",
    hoverBg: "color-mix(in srgb, var(--vk-color-text) 4%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "editorial-underline",
    activeBg: "color-mix(in srgb, var(--vk-color-text) 4%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid transparent",
    activeShadow: "inset 0 -2px 0 var(--vk-color-primary)",
    activeMark: "underline",
    activeIconColor: "var(--vk-color-primary)",
  },
  "kinetic-typography": {
    effect: "tint-slide",
    iconMotion: "nudge-right",
    itemRadius: "4px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "kinetic-bar",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 30%, transparent)",
    activeShadow: "0 3px 10px color-mix(in srgb, var(--vk-color-primary) 12%, transparent)",
    activeMark: "bar-left",
    activeIconColor: "var(--vk-color-primary)",
  },

  // H. Tone & Contrast
  "dark-mode": {
    effect: "tonal-pill",
    iconMotion: "none",
    itemRadius: "8px",
    hoverBg: "var(--vk-color-surface-alt)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid var(--vk-color-border)",
    hoverShadow: "0 2px 10px color-mix(in srgb, #000000 32%, transparent)",
    activeStyle: "dark-tier",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 16%, var(--vk-color-surface-alt))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 55%, var(--vk-color-border))",
    activeShadow: "0 4px 14px color-mix(in srgb, #000000 42%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  monochromatic: {
    effect: "bar-left",
    iconMotion: "none",
    itemRadius: "8px",
    hoverBg: "color-mix(in srgb, var(--vk-color-text) 9%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "mono-solid",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "1px solid var(--vk-color-primary)",
    activeShadow: "0 3px 10px color-mix(in srgb, var(--vk-color-primary) 20%, transparent)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  "high-contrast": {
    effect: "invert-snap",
    iconMotion: "invert",
    itemRadius: "4px",
    hoverBg: "var(--vk-color-text)",
    hoverColor: "var(--vk-color-bg)",
    hoverBorder: "2px solid var(--vk-color-text)",
    hoverShadow: "none",
    activeStyle: "hc-invert",
    activeBg: "var(--vk-color-text)",
    activeColor: "var(--vk-color-bg)",
    activeBorder: "2.5px solid var(--vk-color-text)",
    activeShadow: "inset 0 -2px 0 var(--vk-color-accent)",
    activeMark: "underline",
    activeIconColor: "var(--vk-color-bg)",
  },

  // I. Craft & Organic
  "organic-hand-drawn": {
    effect: "sketch-underline",
    iconMotion: "tilt",
    itemRadius: "14px 5px 12px 6px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 8%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1.5px solid var(--vk-color-text)",
    hoverShadow: "2px 3px 0 color-mix(in srgb, var(--vk-color-text) 18%, transparent)",
    activeStyle: "hand-sketch",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 13%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "2px solid var(--vk-color-text)",
    activeShadow: "3px 3px 0 color-mix(in srgb, var(--vk-color-text) 24%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  "corporate-memphis": {
    effect: "clay-puff",
    iconMotion: "tilt",
    itemRadius: "14px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1.5px solid color-mix(in srgb, var(--vk-color-primary) 35%, var(--vk-color-border))",
    hoverShadow: "3px 3px 0 color-mix(in srgb, var(--vk-color-accent) 34%, transparent)",
    activeStyle: "memphis-pill",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "1.5px solid var(--vk-color-text)",
    activeShadow: "3px 4px 0 color-mix(in srgb, var(--vk-color-accent) 45%, transparent)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  "isometric-3d": {
    effect: "iso-extrude",
    iconMotion: "nudge-right",
    itemRadius: "6px",
    hoverBg: "var(--vk-color-surface)",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1.5px solid var(--vk-color-primary)",
    hoverShadow: "3px 4px 0 color-mix(in srgb, var(--vk-color-primary) 45%, var(--vk-color-border))",
    activeStyle: "iso-plate",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1.5px solid var(--vk-color-primary)",
    activeShadow: "3px 4px 0 var(--vk-color-primary)",
    activeMark: "diamond",
    activeIconColor: "var(--vk-color-primary)",
  },
  "collage-scrapbook": {
    effect: "sketch-underline",
    iconMotion: "tilt",
    itemRadius: "4px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 14%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1.5px dashed var(--vk-color-text)",
    hoverShadow: "3px 3px 0 color-mix(in srgb, var(--vk-color-text) 14%, transparent)",
    activeStyle: "collage-patch",
    activeBg: "color-mix(in srgb, var(--vk-color-accent) 18%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "2px dashed var(--vk-color-text)",
    activeShadow: "3px 3px 0 color-mix(in srgb, var(--vk-color-text) 20%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },

  // J. Motion & Narrative
  scrollytelling: {
    effect: "bar-left",
    iconMotion: "nudge-right",
    itemRadius: "8px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 7%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid transparent",
    hoverShadow: "none",
    activeStyle: "story-chapter",
    activeBg: "color-mix(in srgb, var(--vk-color-primary) 10%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid color-mix(in srgb, var(--vk-color-primary) 26%, var(--vk-color-border))",
    activeShadow: "0 3px 10px color-mix(in srgb, var(--vk-color-text) 8%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-primary)",
  },
  "gamified-ui": {
    effect: "clay-puff",
    iconMotion: "scale-sm",
    itemRadius: "12px",
    hoverBg: "color-mix(in srgb, var(--vk-color-primary) 12%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "2px solid var(--vk-color-primary)",
    hoverShadow: "0 3px 0 color-mix(in srgb, var(--vk-color-primary) 55%, var(--vk-color-text))",
    activeStyle: "game-badge",
    activeBg: "var(--vk-color-primary)",
    activeColor: "var(--vk-color-primary-contrast)",
    activeBorder: "2px solid var(--vk-color-text)",
    activeShadow: "0 3px 0 var(--vk-color-text)",
    activeMark: "none",
    activeIconColor: "var(--vk-color-primary-contrast)",
  },
  "generative-ai-adaptive": {
    effect: "glass-sheen",
    iconMotion: "glow",
    itemRadius: "10px",
    hoverBg: "color-mix(in srgb, var(--vk-color-accent) 10%, var(--vk-color-surface))",
    hoverColor: "var(--vk-color-text)",
    hoverBorder: "1px solid color-mix(in srgb, var(--vk-color-accent) 42%, var(--vk-color-border))",
    hoverShadow: "0 4px 14px color-mix(in srgb, var(--vk-color-accent) 16%, transparent)",
    activeStyle: "ai-adaptive",
    activeBg: "color-mix(in srgb, var(--vk-color-accent) 14%, var(--vk-color-surface))",
    activeColor: "var(--vk-color-text)",
    activeBorder: "1px solid var(--vk-color-accent)",
    activeShadow: "0 4px 16px color-mix(in srgb, var(--vk-color-accent) 20%, transparent)",
    activeMark: "dot",
    activeIconColor: "var(--vk-color-accent)",
  },
};

function renderIconHoverRule(iconMotion: SidebarIconMotion): string {
  switch (iconMotion) {
    case "none":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-primary);
  }`;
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
    case "invert":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-bg);
    transform: translateX(2px);
  }`;
    case "glow":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-accent);
    transform: scale(1.06);
  }`;
    case "step":
      return `  :where(.vk-sidebar a:hover svg, .vk-sidebar button:hover svg) {
    color: var(--vk-color-primary);
    transform: translateX(3px);
    transition-timing-function: steps(4, end);
  }`;
  }
}

function renderActiveStateCss(
  dna: SidebarHoverDna,
  slug: DesignUiStyleSlug,
): string {
  const activeSel =
    ':where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"], .vk-nav a[aria-current="page"], .vk-nav [data-active="true"])';

  const isGradientBg = dna.activeBg.trim().startsWith("linear-gradient(");
  const bgColorFallback = isGradientBg
    ? "var(--vk-color-surface-alt)"
    : dna.activeBg;

  const activeDecls: string[] = [
    `background: ${dna.activeBg};`,
    `background-color: ${bgColorFallback};`,
    `color: ${dna.activeColor};`,
    `border: ${dna.activeBorder};`,
    `border-radius: ${dna.itemRadius};`,
    "font-weight: 700;",
  ];

  if (slug !== "flat-design" && dna.activeShadow !== "none") {
    activeDecls.push(`box-shadow: ${dna.activeShadow};`);
  }

  if (dna.activeMark === "bar-left") {
    const barW =
      slug === "bauhaus"
        ? "6px"
        : slug === "swiss-typographic" ||
            slug === "fluent-design" ||
            slug === "kinetic-typography"
          ? "4px"
          : "3px";
    const barColor =
      slug === "swiss-typographic"
        ? "var(--vk-color-text)"
        : slug === "aurora-mesh-gradient"
          ? "var(--vk-color-accent)"
          : "var(--vk-color-primary)";
    activeDecls.push(`border-left: ${barW} solid ${barColor};`);
  }

  if (dna.activeStyle === "iso-plate" || dna.activeStyle === "game-badge") {
    activeDecls.push("border-bottom-width: 3px;");
  }
  if (dna.activeStyle === "iso-plate") {
    activeDecls.push("border-right-width: 3px;");
  }
  if (dna.activeMark === "underline") {
    activeDecls.push("text-decoration: underline;", "text-underline-offset: 4px;");
  }

  const rules: string[] = [
    `${activeSel} {\n  ${activeDecls.join("\n  ")}\n}`,
  ];

  const iconColor = dna.activeIconColor ?? dna.activeColor;
  rules.push(
    `:where(.vk-sidebar a[aria-current="page"] svg, .vk-sidebar [data-active="true"] svg, .vk-nav a[aria-current="page"] svg, .vk-nav [data-active="true"] svg) {\n  color: ${iconColor};\n}`,
  );

  switch (dna.activeMark) {
    case "dot":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "";
  margin-left: auto;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background-color: ${iconColor};
  flex-shrink: 0;
}`);
      break;
    case "square":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "";
  margin-left: auto;
  width: 8px;
  height: 8px;
  background-color: ${iconColor};
  flex-shrink: 0;
}`);
      break;
    case "diamond":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "";
  margin-left: auto;
  width: 8px;
  height: 8px;
  background-color: ${iconColor};
  transform: rotate(45deg);
  flex-shrink: 0;
}`);
      break;
    case "slash":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "//";
  margin-left: auto;
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
}`);
      break;
    case "hud-on":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: "[ON]";
  margin-left: auto;
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  color: var(--vk-color-accent);
}`);
      break;
    case "arrow-gt":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::after {
  content: ">";
  margin-left: auto;
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
}`);
      break;
    case "prompt-gt-left":
      rules.push(`:where(.vk-sidebar a[aria-current="page"], .vk-sidebar [data-active="true"])::before {
  content: ">";
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 700;
  color: var(--vk-color-bg);
}`);
      break;
    case "none":
    case "bar-left":
    case "underline":
      break;
  }

  return rules.join("\n");
}

/**
 * Renders zero-specificity (`:where(...)`) hover and persistent active-state
 * CSS for `.vk-sidebar` and `.vk-nav` items across all 37 UI/UX styles.
 */
export function renderSidebarHoverKitCss(
  dna: SidebarHoverDna,
  motion: MotionProfile,
  slug: DesignUiStyleSlug,
): string {
  const hoverDecls: string[] = [
    `background: ${dna.hoverBg};`,
    `color: ${dna.hoverColor};`,
    `border: ${dna.hoverBorder};`,
    `border-radius: ${dna.itemRadius};`,
  ];

  // Respect L20: flat-design must never emit box-shadow
  if (slug !== "flat-design" && dna.hoverShadow !== "none") {
    hoverDecls.push(`box-shadow: ${dna.hoverShadow};`);
  }

  // Effect-specific motion & structural accents
  switch (dna.effect) {
    case "tint-slide":
      hoverDecls.push(
        slug === "kinetic-typography"
          ? "transform: translateX(4px);"
          : "transform: translateX(2px);",
      );
      if (slug === "kinetic-typography") {
        hoverDecls.push("border-left: 3px solid var(--vk-color-primary);");
      }
      break;
    case "bar-left":
      hoverDecls.push(
        slug === "bauhaus"
          ? "border-left: 5px solid var(--vk-color-primary);"
          : "border-left: 3px solid var(--vk-color-primary);",
      );
      break;
    case "underline-editorial":
      hoverDecls.push("text-decoration: underline;", "text-underline-offset: 4px;");
      if (slug === "swiss-typographic") {
        hoverDecls.push("border-left: 3px solid var(--vk-color-text);");
      }
      break;
    case "clay-puff":
      hoverDecls.push("transform: translateY(-1px);");
      if (slug === "gamified-ui") {
        hoverDecls.push("border-bottom-width: 3px;");
      }
      break;
    case "hard-offset":
      hoverDecls.push("transform: translate(-2px, -2px);");
      break;
    case "iso-extrude":
      hoverDecls.push(
        "transform: translate(-1px, -2px);",
        "border-right-width: 3px;",
        "border-bottom-width: 3px;",
      );
      break;
    case "pixel-step":
      hoverDecls.push(
        "transform: translateX(4px);",
        "transition-timing-function: steps(4, end);",
      );
      break;
    case "glass-sheen":
      if (slug === "spatial-ui") {
        hoverDecls.push("transform: scale(1.015);");
      }
      break;
    case "glow-bracket":
      if (slug === "cyberpunk-scifi") {
        hoverDecls.push(
          "clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px));",
        );
      } else if (slug === "vaporwave-synthwave") {
        hoverDecls.push("border-bottom: 2px solid var(--vk-color-accent);");
      }
      break;
    case "sketch-underline":
      hoverDecls.push("text-decoration: underline;", "text-underline-offset: 4px;");
      break;
    case "flat-block":
    case "invert-snap":
      break;
    case "bevel-press":
    case "neumorphic-inset":
    case "tonal-pill":
      if (slug === "liquid-glass") {
        hoverDecls.push("transform: translateX(2px);");
      }
      break;
  }

  const extraRules: string[] = [];

  if (slug === "terminal" || slug === "pixel-art-8bit") {
    extraRules.push(`  :where(.vk-sidebar a:not([aria-current="page"]):not([data-active="true"]):hover, .vk-sidebar button:not([aria-current="page"]):not([data-active="true"]):hover)::after {
    content: ">";
    margin-left: auto;
    font-family: var(--vk-font-mono);
    font-size: var(--vk-text-xs);
    font-weight: 700;
  }`);
  } else if (slug === "cyberpunk-scifi") {
    extraRules.push(`  :where(.vk-sidebar a:not([aria-current="page"]):not([data-active="true"]):hover, .vk-sidebar button:not([aria-current="page"]):not([data-active="true"]):hover)::after {
    content: "[+]";
    margin-left: auto;
    font-family: var(--vk-font-mono);
    font-size: var(--vk-text-xs);
    color: var(--vk-color-accent);
  }`);
  } else if (slug === "manga") {
    extraRules.push(`  :where(.vk-sidebar a:not([aria-current="page"]):not([data-active="true"]):hover, .vk-sidebar button:not([aria-current="page"]):not([data-active="true"]):hover)::after {
    content: "//";
    margin-left: auto;
    font-family: var(--vk-font-mono);
    font-size: var(--vk-text-xs);
    font-weight: 700;
  }`);
  }

  const transitionDur =
    dna.effect === "flat-block" || dna.effect === "invert-snap"
      ? "80ms"
      : `${motion.fastMs}ms`;
  const hoverCss = `@media (hover: hover) and (pointer: fine) {
  :where(.vk-sidebar a:not([aria-current="page"]):not([data-active="true"]):hover, .vk-sidebar button:not([aria-current="page"]):not([data-active="true"]):hover) {
    transition-duration: ${transitionDur};
    ${hoverDecls.join("\n    ")}
  }
${renderIconHoverRule(dna.iconMotion)}${extraRules.length > 0 ? `\n${extraRules.join("\n")}` : ""}
}`;

  const activeCss = renderActiveStateCss(dna, slug);

  return `${hoverCss}\n${activeCss}`;
}
