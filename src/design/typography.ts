export type CuratedFontCategory = "display" | "sans" | "serif" | "mono";
export type CuratedFontFallback = "sans-serif" | "serif" | "monospace";

export interface CuratedFontEntry {
  name: string;
  weights: string;
  category: CuratedFontCategory;
  fallback: CuratedFontFallback;
}

/**
 * Curated allowlist of verified Google Fonts safe for DesignKit iframes
 * (plus system-neutral fallbacks) so agents can pick editorial serif,
 * geometric display, modern UI sans, and technical monospace pairings
 * without opening arbitrary external stylesheet URLs.
 */
export const CURATED_GOOGLE_FONTS: readonly CuratedFontEntry[] = [
  // Existing Style Kit & Foundation fonts
  { name: "Archivo Black", weights: "400", category: "display", fallback: "sans-serif" },
  { name: "Baloo 2", weights: "400;500;600;700", category: "display", fallback: "sans-serif" },
  { name: "Quicksand", weights: "400;500;600;700", category: "sans", fallback: "sans-serif" },
  { name: "Libre Baskerville", weights: "400;700", category: "serif", fallback: "serif" },
  { name: "DM Serif Display", weights: "400", category: "serif", fallback: "serif" },
  { name: "Hedvig Letters Serif", weights: "400", category: "serif", fallback: "serif" },
  { name: "Cal Sans", weights: "400", category: "display", fallback: "sans-serif" },
  { name: "Bungee", weights: "400", category: "display", fallback: "sans-serif" },
  { name: "Space Grotesk", weights: "500;700", category: "display", fallback: "sans-serif" },
  { name: "Space Mono", weights: "400;700", category: "mono", fallback: "monospace" },
  { name: "Fredoka", weights: "400;500;600;700", category: "display", fallback: "sans-serif" },
  { name: "DM Mono", weights: "400;500", category: "mono", fallback: "monospace" },
  { name: "DM Sans", weights: "400;500;600;700;800", category: "sans", fallback: "sans-serif" },
  { name: "Work Sans", weights: "400;600", category: "sans", fallback: "sans-serif" },
  { name: "Plus Jakarta Sans", weights: "600;700;800", category: "display", fallback: "sans-serif" },
  { name: "Inter", weights: "400;500;600;700;800", category: "sans", fallback: "sans-serif" },
  { name: "JetBrains Mono", weights: "400;500", category: "mono", fallback: "monospace" },
  { name: "Manrope", weights: "400;500;600;700;800", category: "sans", fallback: "sans-serif" },
  { name: "Nunito", weights: "400;600;700;800", category: "sans", fallback: "sans-serif" },
  { name: "Nunito Sans", weights: "400;600;700", category: "sans", fallback: "sans-serif" },
  { name: "IBM Plex Mono", weights: "400;500;600", category: "mono", fallback: "monospace" },
  // Agency-grade Figma pairings
  { name: "Instrument Serif", weights: "400", category: "serif", fallback: "serif" },
  { name: "Playfair Display", weights: "500;600;700", category: "serif", fallback: "serif" },
  { name: "Fraunces", weights: "500;600;700", category: "serif", fallback: "serif" },
  { name: "Cormorant Garamond", weights: "500;600;700", category: "serif", fallback: "serif" },
  { name: "Syne", weights: "500;600;700;800", category: "display", fallback: "sans-serif" },
  { name: "Outfit", weights: "400;500;600;700", category: "display", fallback: "sans-serif" },
  { name: "Sora", weights: "400;500;600;700", category: "display", fallback: "sans-serif" },
  { name: "Bricolage Grotesque", weights: "500;600;700;800", category: "display", fallback: "sans-serif" },
  { name: "Onest", weights: "400;500;600;700", category: "sans", fallback: "sans-serif" },
  { name: "Geist", weights: "400;500;600;700", category: "sans", fallback: "sans-serif" },
  { name: "Geist Mono", weights: "400;500;600", category: "mono", fallback: "monospace" },
  { name: "Poppins", weights: "400;500;600;700", category: "sans", fallback: "sans-serif" },
  { name: "Montserrat", weights: "500;600;700;800", category: "display", fallback: "sans-serif" },
  { name: "Lato", weights: "400;700", category: "sans", fallback: "sans-serif" },
  { name: "IBM Plex Sans", weights: "400;500;600;700", category: "sans", fallback: "sans-serif" },
  { name: "Lora", weights: "400;500;600;700", category: "serif", fallback: "serif" },
  { name: "Merriweather", weights: "400;700", category: "serif", fallback: "serif" },
  { name: "Fira Code", weights: "400;500;600", category: "mono", fallback: "monospace" },
  { name: "Source Serif 4", weights: "400;600;700", category: "serif", fallback: "serif" },
] as const;

export const CURATED_FONT_WEIGHT_MAP: ReadonlyMap<string, string> = new Map(
  CURATED_GOOGLE_FONTS.map((f) => [f.name, f.weights]),
);

const CURATED_FONT_BY_LOWER = new Map<string, CuratedFontEntry>(
  CURATED_GOOGLE_FONTS.map((f) => [f.name.toLowerCase(), f]),
);

export function resolveCuratedGoogleFont(
  name: string | null | undefined,
): CuratedFontEntry | null {
  if (typeof name !== "string") return null;
  const normalized = name.trim().toLowerCase();
  if (!normalized) return null;
  return CURATED_FONT_BY_LOWER.get(normalized) ?? null;
}

export function isCuratedGoogleFont(name: string | null | undefined): boolean {
  return resolveCuratedGoogleFont(name) !== null;
}

export function buildCuratedFontStack(
  fontName: string,
  role: "display" | "body" | "mono",
): string {
  const entry = resolveCuratedGoogleFont(fontName);
  const canonical = entry ? entry.name : fontName.trim();
  if (role === "mono" || entry?.fallback === "monospace") {
    return `'${canonical}', ui-monospace, monospace`;
  }
  if (entry?.fallback === "serif") {
    return `'${canonical}', Georgia, serif`;
  }
  return role === "display"
    ? `'${canonical}', 'Inter', system-ui, sans-serif`
    : `'${canonical}', system-ui, sans-serif`;
}

export function extractPrimaryFontName(
  fontStack: string | null | undefined,
  fallback = "Inter",
): string {
  if (typeof fontStack !== "string" || !fontStack.trim()) {
    return fallback;
  }
  const first = fontStack.split(",")[0]?.trim().replace(/^['"]|['"]$/g, "");
  return first || fallback;
}

export function listCuratedGoogleFontsByRole(): {
  display: string[];
  body: string[];
  mono: string[];
} {
  return {
    display: CURATED_GOOGLE_FONTS.filter(
      (f) => f.category === "display" || f.category === "serif",
    ).map((f) => f.name),
    body: CURATED_GOOGLE_FONTS.filter(
      (f) => f.category === "sans" || f.category === "serif",
    ).map((f) => f.name),
    mono: CURATED_GOOGLE_FONTS.filter((f) => f.category === "mono").map(
      (f) => f.name,
    ),
  };
}
