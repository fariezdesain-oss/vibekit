import type { DesignUiStyleSlug } from "@/design/styles/catalog";
import { getCleanModernSkinCss } from "@/design/styles/kit/skins/clean-modern";
import { getCraftOrganicSkinCss } from "@/design/styles/kit/skins/craft-organic";
import { getExpressiveBoldSkinCss } from "@/design/styles/kit/skins/expressive-bold";
import { getLayoutSystemsSkinCss } from "@/design/styles/kit/skins/layout-systems";
import { getMotionNarrativeSkinCss } from "@/design/styles/kit/skins/motion-narrative";
import { getRetroFuturisticSkinCss } from "@/design/styles/kit/skins/retro-futuristic";
import { getTactileDimensionalSkinCss } from "@/design/styles/kit/skins/tactile-dimensional";
import { getToneContrastSkinCss } from "@/design/styles/kit/skins/tone-contrast";
import { getTranslucentFluidSkinCss } from "@/design/styles/kit/skins/translucent-fluid";
import { getTypographicEditorialSkinCss } from "@/design/styles/kit/skins/typographic-editorial";

export function resolveStyleSkinCss(slug: DesignUiStyleSlug): string {
  return (
    getCleanModernSkinCss(slug) ||
    getTypographicEditorialSkinCss(slug) ||
    getToneContrastSkinCss(slug) ||
    getTactileDimensionalSkinCss(slug) ||
    getTranslucentFluidSkinCss(slug) ||
    getExpressiveBoldSkinCss(slug) ||
    getRetroFuturisticSkinCss(slug) ||
    getLayoutSystemsSkinCss(slug) ||
    getCraftOrganicSkinCss(slug) ||
    getMotionNarrativeSkinCss(slug) ||
    ""
  );
}
