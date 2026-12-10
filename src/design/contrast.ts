const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(hex: string): boolean {
  return HEX_COLOR_RE.test(hex.trim());
}

function channelToLinear(channel8Bit: number): number {
  const s = channel8Bit / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const normalized = hex.trim();
  if (!HEX_COLOR_RE.test(normalized)) {
    throw new Error(`Warna hex tidak valid: ${hex}`);
  }
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return (
    0.2126 * channelToLinear(r) +
    0.7152 * channelToLinear(g) +
    0.0722 * channelToLinear(b)
  );
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pickReadableContrast(
  primaryHex: string,
):
  | { ok: true; contrastHex: "#FFFFFF" | "#111827"; ratio: number }
  | { ok: false; message: string } {
  const normalized = primaryHex.trim();
  if (!isValidHexColor(normalized)) {
    return {
      ok: false,
      message: "Warna utama harus berupa format hex 6 digit, misalnya #2563EB.",
    };
  }

  const whiteRatio = contrastRatio("#FFFFFF", normalized);
  const darkRatio = contrastRatio("#111827", normalized);

  if (whiteRatio >= 4.5 && whiteRatio >= darkRatio) {
    return { ok: true, contrastHex: "#FFFFFF", ratio: whiteRatio };
  }
  if (darkRatio >= 4.5) {
    return { ok: true, contrastHex: "#111827", ratio: darkRatio };
  }

  return {
    ok: false,
    message:
      "Warna utama tidak memenuhi kontras minimal 4.5:1 terhadap teks putih maupun gelap. Pilih warna yang lebih gelap atau lebih terang.",
  };
}

function normalizeHex6(hex: string): string | null {
  const trimmed = hex.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`.toUpperCase();
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const normalized = normalizeHex6(hex) ?? "#000000";
  return [
    Number.parseInt(normalized.slice(1, 3), 16),
    Number.parseInt(normalized.slice(3, 5), 16),
    Number.parseInt(normalized.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) =>
    Number.isFinite(n) ? Math.max(0, Math.min(255, Math.round(n))) : 0;
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

export function mixHex(hexA: string, hexB: string, ratioB: number): string {
  const normA = normalizeHex6(hexA);
  const normB = normalizeHex6(hexB);
  if (!normA && !normB) return "#000000";
  if (!normA) return normB!;
  if (!normB) return normA;
  if (!Number.isFinite(ratioB)) return normA;

  const [r1, g1, b1] = hexToRgb(normA);
  const [r2, g2, b2] = hexToRgb(normB);
  const t = Math.max(0, Math.min(1, ratioB));
  return rgbToHex(
    r1 + (r2 - r1) * t,
    g1 + (g2 - g1) * t,
    b1 + (b2 - b1) * t,
  );
}

