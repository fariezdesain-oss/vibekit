import { claymorphismKitAsset } from "@/design/kits/claymorphism";
import { glassmorphismKitAsset } from "@/design/kits/glassmorphism";
import { liquidGlassKitAsset } from "@/design/kits/liquid-glass";
import { maximalismKitAsset } from "@/design/kits/maximalism";
import { neoBrutalismKitAsset } from "@/design/kits/neo-brutalism";
import { neumorphismKitAsset } from "@/design/kits/neumorphism";

export type KitAssetSlug =
  | "neo-brutalism"
  | "claymorphism"
  | "glassmorphism"
  | "liquid-glass"
  | "maximalism"
  | "neumorphism";

export interface DesignKitAsset {
  readonly slug: KitAssetSlug;
  readonly prefix: "nb" | "cl" | "gl" | "mx" | "nm";
  readonly googleFontsUrl: string;
  readonly inlineHeadCss: string;
  readonly baseCss: string;
  readonly extrasCss: string;
  readonly spriteSvg: string;
  readonly catalogBodyHtml: string;
}

export const DESIGN_KIT_ASSETS: Record<KitAssetSlug, DesignKitAsset> = {
  "neo-brutalism": neoBrutalismKitAsset,
  claymorphism: claymorphismKitAsset,
  glassmorphism: glassmorphismKitAsset,
  "liquid-glass": liquidGlassKitAsset,
  maximalism: maximalismKitAsset,
  neumorphism: neumorphismKitAsset,
};
