import type { DesignKitAsset } from "@/design/kits";
import type { DesignUiStylePattern, DesignUiStyleSlug } from "@/design/styles/catalog";

export type StyleDial = 1 | 2 | 3;

export type IconDialect =
  | "line-fine"
  | "line-bold"
  | "solid"
  | "duotone"
  | "emboss"
  | "pixel"
  | "hand"
  | "iso"
  | "hud";

export type MotionEaseName =
  | "standard-out"
  | "emphasized"
  | "soft-spring"
  | "snap"
  | "linear"
  | "steps-4";

export type MotionEnterKind =
  | "none"
  | "fade"
  | "rise"
  | "slide"
  | "scale-in"
  | "wipe"
  | "step";

export type MotionHoverKind =
  | "none"
  | "lift-sm"
  | "lift-md"
  | "sink"
  | "invert"
  | "tint"
  | "underline"
  | "ring"
  | "border-glow"
  | "offset-pull"
  | "tilt-straight"
  | "scale-sm"
  | "wobble";

export type MotionPressKind =
  | "none"
  | "scale-98"
  | "scale-97"
  | "sink-2"
  | "sink-3"
  | "close-offset"
  | "inset"
  | "invert";

export type MotionFocusKind =
  | "ring"
  | "double-ring"
  | "thick-ring"
  | "underline"
  | "bracket";

export interface MotionProfile {
  instantMs: number;
  fastMs: number;
  baseMs: number;
  slowMs: number;
  easeName: MotionEaseName;
  ease: string;
  enter: MotionEnterKind;
  hover: MotionHoverKind;
  press: MotionPressKind;
  focus: MotionFocusKind;
}

export type IconContainerShape =
  | "none"
  | "circle"
  | "squircle"
  | "square"
  | "tilted"
  | "sticker"
  | "hex"
  | "bracket"
  | "pill"
  | "blob";

export type IconFillMode =
  | "none"
  | "solid"
  | "tint-soft"
  | "tint-mid"
  | "tint-strong"
  | "duotone-accent";

export type IconOffsetLayer =
  | "none"
  | "hard-shadow"
  | "emboss-dual"
  | "iso-depth"
  | "ink-bleed"
  | "glow-halo";

export type IconGeometryFilter =
  | "none"
  | "sketch"
  | "pixel"
  | "iso"
  | "hud-corners"
  | "ink-frame"
  | "dashed-accent"
  | "double-frame";

export interface IconDna {
  dialect: IconDialect;
  strokeWidth: number;
  cap: "round" | "square" | "butt";
  join: "round" | "miter" | "bevel";
  fillMode: IconFillMode;
  container: IconContainerShape;
  offsetLayer: IconOffsetLayer;
  geometryFilter: IconGeometryFilter;
  scale?: number;
  accentDot?: boolean;
  toneOpacity?: number;
}

export type ChartBarShape =
  | "flat"
  | "rounded-top"
  | "pill"
  | "outlined"
  | "offset-shadow"
  | "segmented"
  | "hatched"
  | "extruded-3d"
  | "paper-cut"
  | "ink-hatched"
  | "trough"
  | "tonal-pill"
  | "ascii-block";

export type ChartGridlineKind =
  | "none"
  | "hairline"
  | "dashed"
  | "dotted"
  | "ruled"
  | "heavy"
  | "subtle-dark";

export type ChartLineStyle =
  | "straight"
  | "smooth"
  | "stepped"
  | "sketch"
  | "dashed"
  | "bold-ink";

export type ChartAreaFill =
  | "none"
  | "soft"
  | "gradient-tint"
  | "glass"
  | "hatched"
  | "aurora";

export type ChartDonutStyle =
  | "thin"
  | "standard"
  | "thick"
  | "segmented"
  | "square-ring"
  | "framed"
  | "hatched";

export type ChartMarkerKind =
  | "none"
  | "circle"
  | "square"
  | "diamond"
  | "ring"
  | "cross"
  | "primary-shapes";

export type ChartLegendKind =
  | "list-dot"
  | "list-square"
  | "inline-direct"
  | "pills"
  | "mono-table"
  | "compact-bar";

export type ChartValueLabelKind =
  | "axis-below"
  | "direct-top"
  | "mono-inline"
  | "giant-overlay"
  | "ruled-left";

export type ChartProgressStyle =
  | "pill"
  | "square"
  | "segmented"
  | "trough"
  | "hatched"
  | "xp-blocks"
  | "mono-blocks";

export interface ChartDna {
  barShape: ChartBarShape;
  gridline: ChartGridlineKind;
  lineStyle: ChartLineStyle;
  areaFill: ChartAreaFill;
  donutStyle: ChartDonutStyle;
  marker: ChartMarkerKind;
  legend: ChartLegendKind;
  valueLabel: ChartValueLabelKind;
  progressStyle: ChartProgressStyle;
  strokeWidth: number;
  lineCap: "round" | "square";
  lineJoin: "round" | "miter";
  valueFont: "var(--vk-font-body)" | "var(--vk-font-mono)" | "var(--vk-font-display)";
}

export type RadiusFamily = "0-2" | "4-6" | "8-12" | "16-24" | "pill";

export type SurfaceKind =
  | "solid"
  | "tint"
  | "glass"
  | "gradient-band"
  | "textured"
  | "tonal-layered";

export type TabStyleKind =
  | "underline"
  | "pill"
  | "box"
  | "folder"
  | "segmented"
  | "inverted";

export type TableStyleKind =
  | "hairline"
  | "zebra"
  | "boxed"
  | "ledger"
  | "mono-log"
  | "tonal";

export type NavIndicatorKind =
  | "bg"
  | "underline"
  | "left-bar"
  | "pill"
  | "invert"
  | "bracket";

export type ModalVariantKind =
  | "center"
  | "editorial-sheet"
  | "command"
  | "panel-ink"
  | "tonal-sheet"
  | "floating-glass";

export type DropdownMenuStyle =
  | "elevated"
  | "flat-block"
  | "glass-pane"
  | "bevel"
  | "neumorphic"
  | "clay-pill"
  | "hard-offset"
  | "ruled-editorial"
  | "hud-cut"
  | "pixel-box"
  | "tonal-sheet"
  | "sketch-paper"
  | "terminal-list"
  | "manga-panel";

export type DropdownOptionHover =
  | "tint"
  | "invert"
  | "pill-tonal"
  | "left-accent"
  | "underline"
  | "glow-edge"
  | "inset-soft"
  | "step-shift"
  | "bracket-prefix"
  | "ink-slash";

export type DropdownSelectedMark =
  | "check"
  | "dot"
  | "bar-left"
  | "pill-fill"
  | "invert-row"
  | "bracket"
  | "prompt-gt"
  | "diamond"
  | "star-ink"
  | "underline-bold";

export type DropdownOpenMotion =
  | "none"
  | "fade"
  | "drop-sm"
  | "spring-pop"
  | "clip-unfold"
  | "step-open"
  | "slide-left";

export interface DropdownDna {
  menuStyle: DropdownMenuStyle;
  optionHover: DropdownOptionHover;
  selectedMark: DropdownSelectedMark;
  openMotion: DropdownOpenMotion;
  menuRadius: string;
  menuBg: string;
  menuBorder: string;
  menuShadow: string;
  optionRadius: string;
}

export type SidebarHoverEffect =
  | "tint-slide"
  | "flat-block"
  | "bar-left"
  | "underline-editorial"
  | "bevel-press"
  | "neumorphic-inset"
  | "clay-puff"
  | "glass-sheen"
  | "invert-snap"
  | "hard-offset"
  | "glow-bracket"
  | "pixel-step"
  | "tonal-pill"
  | "sketch-underline"
  | "iso-extrude";

export type SidebarIconMotion =
  | "none"
  | "nudge-right"
  | "scale-sm"
  | "tilt"
  | "invert"
  | "glow"
  | "step";

export type SidebarActiveStyle =
  | "bar-left"
  | "flat-solid"
  | "elevated-pill"
  | "swiss-rule"
  | "bevel-recess"
  | "neumorphic-deep"
  | "clay-primary"
  | "glass-rim"
  | "liquid-capsule"
  | "aurora-band"
  | "brutal-invert"
  | "neubrutal-block"
  | "max-double"
  | "manga-ink"
  | "y2k-chrome"
  | "cyber-hud"
  | "vapor-neon"
  | "pixel-block"
  | "terminal-cli"
  | "bauhaus-bar"
  | "bento-tile"
  | "m3-tonal"
  | "you-pill"
  | "fluent-bar"
  | "spatial-float"
  | "editorial-underline"
  | "kinetic-bar"
  | "dark-tier"
  | "mono-solid"
  | "hc-invert"
  | "hand-sketch"
  | "memphis-pill"
  | "iso-plate"
  | "collage-patch"
  | "story-chapter"
  | "game-badge"
  | "ai-adaptive";

export type SidebarActiveMark =
  | "none"
  | "dot"
  | "bar-left"
  | "square"
  | "diamond"
  | "slash"
  | "hud-on"
  | "arrow-gt"
  | "prompt-gt-left"
  | "underline";

export interface SidebarHoverDna {
  effect: SidebarHoverEffect;
  iconMotion: SidebarIconMotion;
  itemRadius: string;
  hoverBg: string;
  hoverColor: string;
  hoverBorder: string;
  hoverShadow: string;
  activeStyle: SidebarActiveStyle;
  activeBg: string;
  activeColor: string;
  activeBorder: string;
  activeShadow: string;
  activeMark: SidebarActiveMark;
  activeIconColor?: string;
}

export interface StyleDna {
  shape: {
    family: RadiusFamily;
    control: string;
    card: string;
    chip: string;
    modal: string;
    badge: string;
  };
  edge: {
    width: string;
    style: "solid" | "double" | "dashed";
    color: string;
    divider: string;
  };
  depth: {
    rest: string;
    hover: string;
    press: string;
    modal: string;
    inset: string;
    glass: boolean;
    blurMax: 0 | 1 | 2;
  };
  surface: {
    kind: SurfaceKind;
    cardBg: string;
    panelBg: string;
    modalBg: string;
    backdropBg: string;
  };
  typography: {
    headingWeight: number;
    headingTracking: string;
    labelCase: "none" | "uppercase";
    labelTracking: string;
    scaleRatio: 1.2 | 1.25 | 1.333;
    bodyLeading: number;
    valueFont: "var(--vk-font-body)" | "var(--vk-font-mono)" | "var(--vk-font-display)";
  };
  density: {
    mode: "airy" | "standard" | "compact";
    controlPadY: string;
    controlPadX: string;
    cardPad: string;
    stackGap: string;
    sectionGap: string;
  };
  controls: {
    checkRadius: string;
    switchRadius: string;
    switchThumbRadius: string;
    tabStyle: TabStyleKind;
    tableStyle: TableStyleKind;
    navIndicator: NavIndicatorKind;
    dropdown: DropdownDna;
    sidebarHover: SidebarHoverDna;
  };
  icon: IconDna;
  chart: ChartDna;
  composition: {
    recipe: string;
    maxAnimated: number;
    maxElevated: number;
    maxGlow: number;
    modalVariant: ModalVariantKind;
  };
}

export interface StyleKitSpec {
  slug: DesignUiStyleSlug;
  prefix: DesignKitAsset["prefix"];
  dials: { energy: StyleDial; rhythm: StyleDial; motion: StyleDial };
  iconDialect: IconDialect;
  motion: MotionProfile;
  dna: StyleDna;
  rationale: Record<"color" | "type" | "icon" | "depth" | "motion", string>;
  skinCss: string;
  asset: DesignKitAsset;
  patterns: readonly DesignUiStylePattern[];
  signatureBlocks: readonly string[];
}
