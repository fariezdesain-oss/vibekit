import type { DesignTokens } from "@/design/foundations/catalog";
import type {
  DesignUiStyleCategory,
  DesignUiStyleDefinition,
  DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { renderStyleShowcaseDocument } from "@/design/styles/kit/showcase";
import { renderCssVariables } from "@/design/tokens";
import type { DesignPlatform } from "@/lib/schemas/design";

export type StyleNavigationKey = "ArrowUp" | "ArrowDown" | "Home" | "End";

export interface ShowcaseQuickJumpItem {
  id: string;
  label: string;
}

export const SHOWCASE_QUICK_JUMPS: readonly ShowcaseQuickJumpItem[] = [
  { id: "identitas", label: "Ringkasan" },
  { id: "tombol", label: "Komponen" },
  { id: "ikon", label: "Ikon" },
  { id: "grafik", label: "Grafik" },
  { id: "gerak", label: "Gerak" },
  { id: "crud", label: "Modal CRUD" },
  { id: "khas", label: "Khas gaya" },
] as const;

export function moveStyleSelection(
  order: readonly DesignUiStyleSlug[],
  current: DesignUiStyleSlug,
  key: StyleNavigationKey,
): DesignUiStyleSlug {
  if (order.length === 0) return current;
  if (key === "Home") return order[0]!;
  if (key === "End") return order[order.length - 1]!;

  const index = order.indexOf(current);
  if (index === -1) return order[0]!;

  if (key === "ArrowUp") {
    return order[(index - 1 + order.length) % order.length]!;
  }
  return order[(index + 1) % order.length]!;
}

export function buildStageDocKey(p: {
  slug: DesignUiStyleSlug;
  platform: DesignPlatform;
  hasMotionRuntime: boolean;
  revision: number;
}): string {
  return `${p.slug}:${p.platform}:${p.hasMotionRuntime ? "m1" : "m0"}:${p.revision}`;
}

export function buildStageDoc(p: {
  slug: DesignUiStyleSlug;
  tokens: DesignTokens;
  platform: DesignPlatform;
  motionRuntimeCode?: string | null;
  nonce?: string;
}): string {
  return renderStyleShowcaseDocument({
    slug: p.slug,
    tokens: p.tokens,
    platform: p.platform,
    interactive: true,
    motionRuntimeCode: p.motionRuntimeCode,
    nonce: p.nonce,
  }).html;
}

export function buildTokenPatchMessage(
  tokens: DesignTokens,
  platform: DesignPlatform,
  slug: DesignUiStyleSlug,
): { type: "vk-set-vars"; css: string } {
  return {
    type: "vk-set-vars",
    css: renderCssVariables(tokens, platform, slug),
  };
}

export function filterDesignUiStyles(
  styles: readonly DesignUiStyleDefinition[],
  query: string,
  categoryFilter: "all" | DesignUiStyleCategory,
): DesignUiStyleDefinition[] {
  const normalizedQuery = query.trim().toLowerCase();
  return styles.filter((style) => {
    if (categoryFilter !== "all" && style.category !== categoryFilter) {
      return false;
    }
    if (!normalizedQuery) return true;
    return (
      style.name.toLowerCase().includes(normalizedQuery) ||
      style.slug.toLowerCase().includes(normalizedQuery) ||
      style.summary.toLowerCase().includes(normalizedQuery) ||
      style.category.toLowerCase().includes(normalizedQuery) ||
      String(style.number) === normalizedQuery
    );
  });
}
