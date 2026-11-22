import type { DesignUiStyleSlug } from "@/design/styles/catalog";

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

export interface MotionProfile {
  fastMs: number;
  baseMs: number;
  slowMs: number;
  ease: string;
  enter: "none" | "rise" | "fade" | "pop" | "slide" | "step";
}

export interface StyleKitSpec {
  slug: DesignUiStyleSlug;
  dials: { energy: StyleDial; rhythm: StyleDial; motion: StyleDial };
  iconDialect: IconDialect;
  motion: MotionProfile;
  rationale: Record<"color" | "type" | "icon" | "depth" | "motion", string>;
  skinCss: string;
  signatureBlocks: readonly string[];
}

