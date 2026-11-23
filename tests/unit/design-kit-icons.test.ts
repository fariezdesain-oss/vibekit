import { describe, expect, it } from "vitest";
import { sanitizeDesignHtml } from "@/design/sanitize";
import {
  buildIconLibrary,
  ICON_NAMES,
  type IconName,
  renderIcon,
} from "@/design/styles/kit/icons";
import type { IconDialect } from "@/design/styles/kit/types";

const ALL_DIALECTS: readonly IconDialect[] = [
  "line-fine",
  "line-bold",
  "solid",
  "duotone",
  "emboss",
  "pixel",
  "hand",
  "iso",
  "hud",
];

const EXPECTED_GLYPHS: readonly IconName[] = [
  "rumah",
  "cari",
  "lonceng",
  "pengguna",
  "pengaturan",
  "kalender",
  "grafik",
  "centang",
  "tutup",
  "tambah",
  "menu",
  "filter",
  "unduh",
  "hapus",
  "ubah",
  "kunci",
  "peta",
  "pesan",
  "file",
  "folder",
  "jam",
  "tautan",
  "mata",
  "info",
];

const BANNED_GLYPHS = ["sparkle", "star", "bolt", "diamond", "robot"] as const;

describe("DesignKit icon engine (24 glyphs x 9 dialects)", () => {
  it("exposes exactly the 24 approved glyph names with no banned glyphs", () => {
    expect(ICON_NAMES).toHaveLength(24);
    expect([...ICON_NAMES]).toEqual([...EXPECTED_GLYPHS]);
    for (const banned of BANNED_GLYPHS) {
      expect(ICON_NAMES).not.toContain(banned);
    }
  });

  it("every glyph renders in every dialect and survives sanitizeDesignHtml with no removals", () => {
    for (const name of ICON_NAMES) {
      for (const dialect of ALL_DIALECTS) {
        const svg = renderIcon(name, dialect);
        expect(svg).toContain("<svg");
        expect(svg).toContain("</svg>");
        expect(svg).toContain('aria-hidden="true"');
        expect(svg).not.toMatch(/#[0-9a-f]{3,8}\b/i);
        expect(svg).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
        expect(Buffer.byteLength(svg, "utf8")).toBeLessThan(700);

        const sanitized = sanitizeDesignHtml(svg);
        expect(sanitized.sanitized).toEqual([]);
        expect(sanitized.html).toContain("<svg");
      }
    }
  });

  it("output is deterministic for identical inputs and respects sizePx", () => {
    for (const dialect of ALL_DIALECTS) {
      const first = renderIcon("rumah", dialect, 24);
      const second = renderIcon("rumah", dialect, 24);
      expect(first).toBe(second);
      expect(first).toContain('width="24"');
      expect(first).toContain('height="24"');
    }
  });

  it("line-fine and line-bold differ in stroke-width attribute", () => {
    for (const name of ICON_NAMES) {
      const fine = renderIcon(name, "line-fine");
      const bold = renderIcon(name, "line-bold");
      expect(fine).toContain('stroke-width="1.5"');
      expect(bold).toContain('stroke-width="2.25"');
      expect(fine).not.toBe(bold);
    }
  });

  it("pixel dialect uses only <rect> on a 12x12 integer grid", () => {
    for (const name of ICON_NAMES) {
      const svg = renderIcon(name, "pixel");
      expect(svg).toContain('viewBox="0 0 12 12"');
      expect(svg).toContain("<rect");
      expect(svg).not.toMatch(/<(path|circle|line|polyline|polygon)\b/i);

      const rectMatches = [...svg.matchAll(/<rect\b([^>]*)/g)];
      expect(rectMatches.length).toBeGreaterThan(0);
      for (const match of rectMatches) {
        const attrs = match[1] ?? "";
        const nums: Record<string, number> = {};
        for (const attr of ["x", "y", "width", "height"]) {
          const valMatch = attrs.match(new RegExp(`${attr}="([^"]+)"`));
          expect(valMatch).not.toBeNull();
          const num = Number(valMatch![1]);
          expect(Number.isInteger(num)).toBe(true);
          expect(num).toBeGreaterThanOrEqual(0);
          expect(num).toBeLessThanOrEqual(12);
          nums[attr] = num;
        }
        expect(nums.width!).toBeGreaterThanOrEqual(1);
        expect(nums.height!).toBeGreaterThanOrEqual(1);
        expect(nums.x! + nums.width!).toBeLessThanOrEqual(12);
        expect(nums.y! + nums.height!).toBeLessThanOrEqual(12);
      }
    }
  });

  it("hand dialect differs from line-fine and preserves multi-segment paths and valid arc flags", () => {
    for (const name of ICON_NAMES) {
      const fine = renderIcon(name, "line-fine");
      const hand = renderIcon(name, "hand");
      expect(hand).not.toBe(fine);
      expect(hand).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
    }

    const arcIcons: Array<[IconName, number]> = [
      ["rumah", 2],
      ["cari", 2],
      ["lonceng", 2],
      ["pengguna", 3],
      ["pengaturan", 2],
      ["kunci", 1],
      ["peta", 3],
      ["jam", 2],
      ["tautan", 2],
      ["mata", 2],
      ["info", 2],
    ];
    const arcRe =
      /A(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))\s+([01])\s+([01])\s+(-?(?:\d+\.?\d*|\.\d+))\s+(-?(?:\d+\.?\d*|\.\d+))/g;

    for (const [name, expectedArcs] of arcIcons) {
      const hand = renderIcon(name, "hand");
      const dMatch = hand.match(/d="([^"]+)"/);
      expect(dMatch).not.toBeNull();
      const d = dMatch![1]!;
      const arcs = [...d.matchAll(arcRe)];
      expect(arcs).toHaveLength(expectedArcs);
      for (const arc of arcs) {
        const rx = Number(arc[1]);
        const ry = Number(arc[2]);
        const x = Number(arc[6]);
        const y = Number(arc[7]);
        expect(rx).toBeGreaterThan(0);
        expect(ry).toBeGreaterThan(0);
        expect(Number.isFinite(x)).toBe(true);
        expect(Number.isFinite(y)).toBe(true);
      }
    }

    const mataHand = renderIcon("mata", "hand");
    expect((mataHand.match(/S/g) ?? []).length).toBeGreaterThanOrEqual(4);
  });

  it("all 9 dialects produce distinct SVG outputs for the same glyph", () => {
    const rendered = new Set(ALL_DIALECTS.map((d) => renderIcon("rumah", d)));
    expect(rendered.size).toBe(ALL_DIALECTS.length);
  });

  it("buildIconLibrary has 24 entries, maps slug to its IconDna, and stays compact & sanitizer-clean", () => {
    const minimalLib = buildIconLibrary("minimalism");
    const pixelLib = buildIconLibrary("pixel-art-8bit");
    const neoLib = buildIconLibrary("neubrutalism");

    for (const lib of [minimalLib, pixelLib, neoLib]) {
      const keys = Object.keys(lib);
      expect(keys).toHaveLength(24);
      for (const name of ICON_NAMES) {
        const svg = lib[name];
        expect(typeof svg).toBe("string");
        expect(Buffer.byteLength(svg, "utf8")).toBeLessThan(1400);
        expect(sanitizeDesignHtml(svg).sanitized).toEqual([]);
      }
    }

    expect(minimalLib.cari).toContain('stroke-width="1.25"');
    expect(pixelLib.cari).toContain('viewBox="0 0 12 12"');
    expect(neoLib.cari).toContain('stroke-width="2.25"');
    expect(new Set([minimalLib.cari, pixelLib.cari, neoLib.cari]).size).toBe(3);
  });
});
