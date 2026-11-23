import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { IconDialect, IconDna } from "@/design/styles/kit/types";

export const ICON_NAMES = [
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
] as const;

export type IconName = (typeof ICON_NAMES)[number];

type PixelRect = readonly [x: number, y: number, w: number, h: number];

interface GlyphDef {
  line: string;
  solid: string;
  tone: string;
  pixel: readonly PixelRect[];
}

const GLYPHS: Record<IconName, GlyphDef> = {
  rumah: {
    line: "M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z",
    solid: "M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5.5v-5.5h-3V21H4a1 1 0 01-1-1z",
    tone: "M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z",
    pixel: [
      [5, 1, 2, 1],
      [3, 2, 6, 1],
      [2, 3, 8, 1],
      [1, 4, 10, 1],
      [2, 5, 8, 2],
      [2, 7, 3, 4],
      [7, 7, 3, 4],
    ],
  },
  cari: {
    line: "M16.5 16.5L21 21M18 11a7 7 0 11-14 0 7 7 0 0114 0z",
    solid:
      "M11 3a8 8 0 104.9 14.3l4.4 4.4 1.4-1.4-4.4-4.4A8 8 0 0011 3zm0 2.5a5.5 5.5 0 110 11 5.5 5.5 0 010-11z",
    tone: "M18 11a7 7 0 11-14 0 7 7 0 0114 0z",
    pixel: [
      [3, 1, 4, 1],
      [2, 2, 1, 1],
      [7, 2, 1, 1],
      [1, 3, 1, 4],
      [8, 3, 1, 4],
      [2, 7, 1, 1],
      [7, 7, 1, 1],
      [3, 8, 4, 1],
      [8, 8, 1, 1],
      [9, 9, 2, 2],
    ],
  },
  lonceng: {
    line: "M18 15V10a6 6 0 10-12 0v5l-2 2v1h16v-1zM10 20a2 2 0 004 0",
    solid: "M18 15V10a6 6 0 10-12 0v5l-2 2v1.5h16V17zm-8 5a2 2 0 004 0z",
    tone: "M18 15V10a6 6 0 10-12 0v5l-2 2v1h16v-1z",
    pixel: [
      [5, 1, 2, 1],
      [3, 2, 6, 2],
      [2, 4, 8, 3],
      [1, 7, 10, 2],
      [5, 10, 2, 1],
    ],
  },
  pengguna: {
    line: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 20a8 8 0 0116 0",
    solid: "M12 3a4 4 0 100 8 4 4 0 000-8zm-8 17a8 8 0 0116 0v1H4z",
    tone: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM4 20a8 8 0 0116 0z",
    pixel: [
      [4, 1, 4, 4],
      [3, 7, 6, 1],
      [2, 8, 8, 3],
    ],
  },
  pengaturan: {
    line: "M12 9a3 3 0 100 6 3 3 0 000-6zM12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z",
    solid: "M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9zM12 9a3 3 0 100 6 3 3 0 000-6z",
    tone: "M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z",
    pixel: [
      [5, 1, 2, 1],
      [2, 2, 8, 2],
      [1, 4, 3, 4],
      [8, 4, 3, 4],
      [2, 8, 8, 2],
      [5, 10, 2, 1],
    ],
  },
  kalender: {
    line: "M4 6h16v14H4zM8 3v4M16 3v4M4 10h16",
    solid: "M8 3v2H4v15h16V5h-4V3h-2v2h-4V3zm-2 7h12v8H6z",
    tone: "M4 6h16v4H4z",
    pixel: [
      [3, 1, 1, 2],
      [8, 1, 1, 2],
      [1, 3, 10, 2],
      [1, 5, 1, 6],
      [10, 5, 1, 6],
      [1, 10, 10, 1],
      [4, 7, 2, 2],
    ],
  },
  grafik: {
    line: "M4 20h16M6 16v-4M12 16V7M18 16v-7",
    solid: "M3 19h18v2H3zm2-7h3v6H5zm5.5-5h3v11h-3zM16 9h3v9h-3z",
    tone: "M5 12h3v4H5zM10.5 7h3v9h-3zM16 9h3v7h-3z",
    pixel: [
      [2, 6, 2, 3],
      [5, 2, 2, 7],
      [8, 4, 2, 5],
      [1, 10, 10, 1],
    ],
  },
  centang: {
    line: "M5 12.5l4.5 4.5L19 7.5",
    solid:
      "M12 2a10 10 0 100 20 10 10 0 000-20zm-1.2 13.8L7 12l1.4-1.4 2.4 2.4 4.8-4.8L17 9.6z",
    tone: "M12 3a9 9 0 100 18 9 9 0 000-18z",
    pixel: [
      [9, 2, 2, 2],
      [7, 4, 2, 2],
      [5, 6, 2, 2],
      [1, 6, 2, 2],
      [3, 8, 2, 2],
    ],
  },
  tutup: {
    line: "M6 6l12 12M18 6L6 18",
    solid:
      "M12 2a10 10 0 100 20 10 10 0 000-20zm3.5 12.1l-1.4 1.4L12 13.4l-2.1 2.1-1.4-1.4 2.1-2.1-2.1-2.1 1.4-1.4 2.1 2.1 2.1-2.1 1.4 1.4-2.1 2.1z",
    tone: "M12 3a9 9 0 100 18 9 9 0 000-18z",
    pixel: [
      [2, 2, 2, 2],
      [8, 2, 2, 2],
      [4, 4, 4, 4],
      [2, 8, 2, 2],
      [8, 8, 2, 2],
    ],
  },
  tambah: {
    line: "M12 5v14M5 12h14",
    solid: "M12 2a10 10 0 100 20 10 10 0 000-20zm1 9h4v2h-4v4h-2v-4H7v-2h4V7h2z",
    tone: "M12 3a9 9 0 100 18 9 9 0 000-18z",
    pixel: [
      [5, 2, 2, 8],
      [2, 5, 8, 2],
    ],
  },
  menu: {
    line: "M4 6h16M4 12h16M4 18h16",
    solid: "M3 5h18v3H3zm0 5.5h18v3H3zm0 5.5h18v3H3z",
    tone: "M4 5h16v3H4zM4 11h16v2H4zM4 17h16v2H4z",
    pixel: [
      [1, 2, 10, 2],
      [1, 5, 10, 2],
      [1, 8, 10, 2],
    ],
  },
  filter: {
    line: "M4 5h16l-6 7v6l-4 2v-8z",
    solid: "M3 4h18l-7 8.2v6.3l-4 2v-8.3z",
    tone: "M4 5h16l-6 7v6l-4 2v-8z",
    pixel: [
      [1, 2, 10, 2],
      [3, 4, 6, 2],
      [5, 6, 2, 4],
    ],
  },
  unduh: {
    line: "M12 4v11m0 0l-4-4m4 4l4-4M4 18v2h16v-2",
    solid: "M11 3h2v8.2l2.6-2.6 1.4 1.4-5 5-5-5 1.4-1.4L11 11.2zM4 17h16v4H4z",
    tone: "M4 15h16v5H4z",
    pixel: [
      [5, 1, 2, 5],
      [3, 4, 2, 2],
      [7, 4, 2, 2],
      [4, 6, 4, 1],
      [5, 7, 2, 1],
      [2, 9, 8, 2],
    ],
  },
  hapus: {
    line: "M4 7h16M9 4h6M6 7l1 13h10l1-13M10 11v5M14 11v5",
    solid: "M9 3h6v2h5v2H4V5h5zm-3 5h12l-1 13H7zm4 3v7h1.5v-7zm3.5 0v7H15v-7z",
    tone: "M6 7l1 13h10l1-13z",
    pixel: [
      [4, 1, 4, 1],
      [2, 2, 8, 2],
      [3, 4, 2, 7],
      [5, 4, 2, 2],
      [5, 9, 2, 2],
      [7, 4, 2, 7],
    ],
  },
  ubah: {
    line: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
    solid: "M3 16.5V21h4.5l10-10-4.5-4.5zM18.7 3.3l2 2-1.9 1.9-4.5-4.5 1.9-1.9z",
    tone: "M4 20h4L19 9l-4-4L4 16z",
    pixel: [
      [8, 1, 3, 3],
      [6, 3, 3, 3],
      [4, 5, 3, 3],
      [2, 7, 3, 3],
      [1, 9, 2, 2],
    ],
  },
  kunci: {
    line: "M5 11h14v9H5zM8 11V7a4 4 0 018 0v4",
    solid:
      "M7 10V7a5 5 0 0110 0v3h2v11H5V10zm2 0h6V7a3 3 0 00-6 0zm3 4a1.5 1.5 0 100 3 1.5 1.5 0 000-3z",
    tone: "M5 11h14v9H5z",
    pixel: [
      [4, 1, 4, 1],
      [3, 2, 2, 3],
      [7, 2, 2, 3],
      [2, 5, 8, 2],
      [2, 7, 3, 2],
      [7, 7, 3, 2],
      [2, 9, 8, 2],
    ],
  },
  peta: {
    line: "M12 21s-6-5.5-6-10a6 6 0 1112 0c0 4.5-6 10-6 10zM12 9a2 2 0 100 4 2 2 0 000-4z",
    solid:
      "M12 2a7 7 0 00-7 7c0 5.2 7 12.5 7 12.5S19 14.2 19 9a7 7 0 00-7-7zm0 4.5a2.5 2.5 0 110 5 2.5 2.5 0 010-5z",
    tone: "M12 21s-6-5.5-6-10a6 6 0 1112 0c0 4.5-6 10-6 10z",
    pixel: [
      [4, 1, 4, 2],
      [3, 3, 2, 3],
      [7, 3, 2, 3],
      [3, 6, 6, 2],
      [4, 8, 4, 2],
      [5, 10, 2, 1],
    ],
  },
  pesan: {
    line: "M4 5h16v11H9l-5 4z",
    solid: "M3 4h18v13H9l-6 4zm4 4v2h10V8zm0 4v2h7v-2z",
    tone: "M4 5h16v11H9l-5 4z",
    pixel: [
      [1, 2, 10, 6],
      [2, 8, 3, 2],
      [1, 10, 2, 1],
    ],
  },
  file: {
    line: "M6 3h8l4 4v14H6zM14 3v4h4",
    solid: "M5 2h9l5 5v15H5zm8 2v4h4zm-5 7v2h8v-2zm0 4v2h6v-2z",
    tone: "M6 3h8l4 4v14H6z",
    pixel: [
      [2, 1, 6, 1],
      [2, 2, 1, 9],
      [7, 2, 2, 2],
      [9, 4, 1, 7],
      [2, 10, 8, 1],
      [4, 5, 4, 1],
      [4, 7, 4, 1],
    ],
  },
  folder: {
    line: "M3 6h6l2 2h10v11H3z",
    solid: "M2 5h7l2 2h11v12H2z",
    tone: "M3 6h6l2 2h10v11H3z",
    pixel: [
      [1, 2, 4, 2],
      [1, 4, 10, 6],
    ],
  },
  jam: {
    line: "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 7v5l3 2",
    solid:
      "M12 2a10 10 0 100 20 10 10 0 000-20zm-1 4h2v5.4l3.5 2.3-1.1 1.7-4.4-2.9z",
    tone: "M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    pixel: [
      [3, 1, 6, 1],
      [1, 3, 1, 6],
      [10, 3, 1, 6],
      [2, 2, 1, 1],
      [9, 2, 1, 1],
      [2, 9, 1, 1],
      [9, 9, 1, 1],
      [3, 10, 6, 1],
      [5, 3, 2, 4],
      [7, 6, 2, 1],
    ],
  },
  tautan: {
    line: "M10 14l4-4M9 17H7a4 4 0 010-8h2M15 7h2a4 4 0 010 8h-2",
    solid:
      "M9 17H7A4.5 4.5 0 017 8h2v2.5H7a2 2 0 000 4h2zm6-9h2a4.5 4.5 0 010 9h-2v-2.5h2a2 2 0 000-4h-2zm-6 3h6v2H9z",
    tone: "M9 17H7a4 4 0 010-8h2zM15 7h2a4 4 0 010 8h-2z",
    pixel: [
      [2, 3, 3, 1],
      [1, 4, 1, 4],
      [2, 8, 3, 1],
      [7, 3, 3, 1],
      [10, 4, 1, 4],
      [7, 8, 3, 1],
      [4, 5, 4, 2],
    ],
  },
  mata: {
    line: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
    solid:
      "M12 5C6 5 2 12 2 12s4 7 10 7 10-7 10-7-4-7-10-7zm0 3.5a3.5 3.5 0 110 7 3.5 3.5 0 010-7z",
    tone: "M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z",
    pixel: [
      [3, 3, 6, 1],
      [1, 4, 2, 4],
      [9, 4, 2, 4],
      [5, 5, 2, 2],
      [3, 8, 6, 1],
    ],
  },
  info: {
    line: "M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 11v5M12 8h.01",
    solid: "M12 2a10 10 0 100 20 10 10 0 000-20zm1 15h-2v-6h2zm0-8h-2V7h2z",
    tone: "M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    pixel: [
      [3, 1, 6, 1],
      [1, 3, 1, 6],
      [10, 3, 1, 6],
      [2, 2, 1, 1],
      [9, 2, 1, 1],
      [2, 9, 1, 1],
      [9, 9, 1, 1],
      [3, 10, 6, 1],
      [5, 3, 2, 2],
      [5, 6, 2, 3],
    ],
  },
};

function fmt(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function hashSeed(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i += 1) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const SVG_NUM_AT_START_RE = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/;

/**
 * Deterministically converts straight SVG segments into lightly curved quadratic
 * sketch strokes using a command-aware character scanner so compact arc flags
 * (e.g. `01-1`) and all curve commands parse without token desynchronization.
 */
function sketchifyPath(d: string, name: IconName): string {
  const seed = hashSeed(name);
  let pos = 0;
  let step = 0;
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;
  let activeCmd = "";
  const out: string[] = [];

  const skipSep = () => {
    while (pos < d.length && /[\s,]/.test(d[pos]!)) {
      pos += 1;
    }
  };

  const nextNum = (): number | null => {
    skipSep();
    const m = SVG_NUM_AT_START_RE.exec(d.slice(pos));
    if (!m) return null;
    pos += m[0].length;
    return Number(m[0]);
  };

  const nextFlag = (): number | null => {
    skipSep();
    const ch = d[pos];
    if (ch !== "0" && ch !== "1") return null;
    pos += 1;
    return Number(ch);
  };

  const wobble = (span: number): number => {
    step += 1;
    const h = (seed ^ (step * 2654435761)) >>> 0;
    const norm = ((h % 9) - 4) / 4; // [-1, 1]
    return norm * span;
  };

  while (pos < d.length) {
    skipSep();
    if (pos >= d.length) break;

    const ch = d[pos]!;
    if (/[a-zA-Z]/.test(ch)) {
      activeCmd = ch;
      pos += 1;
    } else if (!activeCmd) {
      pos += 1;
      continue;
    }

    switch (activeCmd) {
      case "M":
      case "m": {
        const x = nextNum();
        const y = nextNum();
        if (x === null || y === null) {
          activeCmd = "";
          break;
        }
        const isRel = activeCmd === "m";
        cx = isRel ? cx + x : x;
        cy = isRel ? cy + y : y;
        sx = cx;
        sy = cy;
        out.push(`M${fmt(cx)} ${fmt(cy)}`);
        activeCmd = isRel ? "l" : "L";
        break;
      }
      case "L":
      case "l": {
        const x = nextNum();
        const y = nextNum();
        if (x === null || y === null) {
          activeCmd = "";
          break;
        }
        const nx = activeCmd === "l" ? cx + x : x;
        const ny = activeCmd === "l" ? cy + y : y;
        const mx = (cx + nx) / 2 + wobble(0.45);
        const my = (cy + ny) / 2 + wobble(0.45);
        out.push(`Q${fmt(mx)} ${fmt(my)} ${fmt(nx)} ${fmt(ny)}`);
        cx = nx;
        cy = ny;
        break;
      }
      case "H":
      case "h": {
        const x = nextNum();
        if (x === null) {
          activeCmd = "";
          break;
        }
        const nx = activeCmd === "h" ? cx + x : x;
        const mx = (cx + nx) / 2;
        const my = cy + wobble(0.45);
        out.push(`Q${fmt(mx)} ${fmt(my)} ${fmt(nx)} ${fmt(cy)}`);
        cx = nx;
        break;
      }
      case "V":
      case "v": {
        const y = nextNum();
        if (y === null) {
          activeCmd = "";
          break;
        }
        const ny = activeCmd === "v" ? cy + y : y;
        const mx = cx + wobble(0.45);
        const my = (cy + ny) / 2;
        out.push(`Q${fmt(mx)} ${fmt(my)} ${fmt(cx)} ${fmt(ny)}`);
        cy = ny;
        break;
      }
      case "A":
      case "a": {
        const rx = nextNum();
        const ry = nextNum();
        const rot = nextNum();
        const large = nextFlag();
        const sweep = nextFlag();
        const x = nextNum();
        const y = nextNum();
        if (
          rx === null ||
          ry === null ||
          rot === null ||
          large === null ||
          sweep === null ||
          x === null ||
          y === null
        ) {
          activeCmd = "";
          break;
        }
        const nx = activeCmd === "a" ? cx + x : x;
        const ny = activeCmd === "a" ? cy + y : y;
        const wrx = Math.max(0.5, rx + wobble(0.25));
        const wry = Math.max(0.5, ry + wobble(0.25));
        out.push(
          `A${fmt(wrx)} ${fmt(wry)} ${fmt(rot)} ${large} ${sweep} ${fmt(nx)} ${fmt(ny)}`,
        );
        cx = nx;
        cy = ny;
        break;
      }
      case "C":
      case "c": {
        const ax1 = nextNum();
        const ay1 = nextNum();
        const ax2 = nextNum();
        const ay2 = nextNum();
        const ax = nextNum();
        const ay = nextNum();
        if (
          ax1 === null ||
          ay1 === null ||
          ax2 === null ||
          ay2 === null ||
          ax === null ||
          ay === null
        ) {
          activeCmd = "";
          break;
        }
        const isRel = activeCmd === "c";
        const x1 = isRel ? cx + ax1 : ax1;
        const y1 = isRel ? cy + ay1 : ay1;
        const x2 = isRel ? cx + ax2 : ax2;
        const y2 = isRel ? cy + ay2 : ay2;
        const nx = isRel ? cx + ax : ax;
        const ny = isRel ? cy + ay : ay;
        out.push(
          `C${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)} ${fmt(nx)} ${fmt(ny)}`,
        );
        cx = nx;
        cy = ny;
        break;
      }
      case "S":
      case "s":
      case "Q":
      case "q": {
        const ax1 = nextNum();
        const ay1 = nextNum();
        const ax = nextNum();
        const ay = nextNum();
        if (ax1 === null || ay1 === null || ax === null || ay === null) {
          activeCmd = "";
          break;
        }
        const upper = activeCmd.toUpperCase();
        const isRel = activeCmd !== upper;
        const x1 = isRel ? cx + ax1 : ax1;
        const y1 = isRel ? cy + ay1 : ay1;
        const nx = isRel ? cx + ax : ax;
        const ny = isRel ? cy + ay : ay;
        out.push(`${upper}${fmt(x1)} ${fmt(y1)} ${fmt(nx)} ${fmt(ny)}`);
        cx = nx;
        cy = ny;
        break;
      }
      case "T":
      case "t": {
        const ax = nextNum();
        const ay = nextNum();
        if (ax === null || ay === null) {
          activeCmd = "";
          break;
        }
        const nx = activeCmd === "t" ? cx + ax : ax;
        const ny = activeCmd === "t" ? cy + ay : ay;
        out.push(`T${fmt(nx)} ${fmt(ny)}`);
        cx = nx;
        cy = ny;
        break;
      }
      case "z":
      case "Z": {
        const mx = (cx + sx) / 2 + wobble(0.4);
        const my = (cy + sy) / 2 + wobble(0.4);
        out.push(`Q${fmt(mx)} ${fmt(my)} ${fmt(sx)} ${fmt(sy)}`);
        cx = sx;
        cy = sy;
        activeCmd = "";
        break;
      }
      default:
        activeCmd = "";
        break;
    }
  }

  return out.join("");
}

function wrapSvg(
  size: number,
  viewBox: string,
  attrs: string,
  body: string,
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${size}" height="${size}" ${attrs} aria-hidden="true">${body}</svg>`;
}

export function renderIcon(
  name: IconName,
  dialect: IconDialect,
  sizePx = 20,
): string {
  const glyph = GLYPHS[name];
  const size = Math.max(8, Math.round(sizePx));

  switch (dialect) {
    case "line-fine":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`,
        `<path d="${glyph.line}"/>`,
      );

    case "line-bold":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square" stroke-linejoin="miter"`,
        `<path d="${glyph.line}"/>`,
      );

    case "solid":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="currentColor" stroke="none"`,
        `<path d="${glyph.solid}"/>`,
      );

    case "duotone":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"`,
        `<path d="${glyph.tone}" fill="var(--vk-color-accent,currentColor)" stroke="none" opacity="0.24"/><path d="${glyph.line}"/>`,
      );

    case "emboss":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"`,
        `<g transform="translate(-0.6,-0.6)" opacity="0.5"><path d="${glyph.line}" stroke="var(--vk-color-bg,currentColor)"/></g><g transform="translate(0.7,0.8)" opacity="0.3"><path d="${glyph.line}"/></g><path d="${glyph.line}"/>`,
      );

    case "pixel": {
      const rects = glyph.pixel
        .map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`)
        .join("");
      return wrapSvg(
        size,
        "0 0 12 12",
        `fill="currentColor" stroke="none"`,
        rects,
      );
    }

    case "hand": {
      const sketched = sketchifyPath(glyph.line, name);
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"`,
        `<g transform="rotate(-1.2 12 12)"><path d="${sketched}"/></g>`,
      );
    }

    case "iso":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"`,
        `<g transform="translate(12,13.6) scale(0.84,0.6) rotate(-26) translate(-12,-12)" opacity="0.32"><path d="${glyph.tone}" fill="var(--vk-color-accent,currentColor)" stroke="none"/><path d="${glyph.line}"/></g><g transform="translate(12,10.8) scale(0.84,0.6) rotate(-26) translate(-12,-12)"><path d="${glyph.line}"/></g>`,
      );

    case "hud":
      return wrapSvg(
        size,
        "0 0 24 24",
        `fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter"`,
        `<path d="M2 6V2h4M18 2h4v4M22 18v4h-4M6 22H2v-4" stroke="var(--vk-color-accent,currentColor)" opacity="0.65"/><g transform="translate(12,12) scale(0.74) translate(-12,-12)"><path d="${glyph.line}"/></g>`,
      );
  }
}

function renderContainerMarkup(dna: IconDna): string {
  switch (dna.container) {
    case "none":
      return "";
    case "circle":
      return `<circle cx="12" cy="12" r="10.5" fill="var(--vk-color-surface-alt,none)" stroke="currentColor" stroke-width="1" opacity="0.28"/>`;
    case "squircle":
      return `<rect x="1.5" y="1.5" width="21" height="21" rx="6" ry="6" fill="var(--vk-color-surface-alt,none)" stroke="currentColor" stroke-width="1" opacity="0.28"/>`;
    case "square":
      return `<rect x="1.5" y="1.5" width="21" height="21" rx="1" ry="1" fill="none" stroke="currentColor" stroke-width="1.25" opacity="0.34"/>`;
    case "tilted":
      return `<g transform="rotate(-3 12 12)"><rect x="2" y="2" width="20" height="20" rx="2" fill="var(--vk-color-surface-alt,none)" stroke="currentColor" stroke-width="1.25" stroke-dasharray="3 2" opacity="0.4"/></g>`;
    case "sticker":
      return `<rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="var(--vk-color-accent,currentColor)" stroke="currentColor" stroke-width="1.5" opacity="0.22"/>`;
    case "hex":
      return `<polygon points="12,1.5 21,6.5 21,17.5 12,22.5 3,17.5 3,6.5" fill="var(--vk-color-surface-alt,none)" stroke="currentColor" stroke-width="1.2" opacity="0.34"/>`;
    case "bracket":
      return `<path d="M6 2.5H2.5V6M18 2.5h3.5V6M21.5 18v3.5H18M6 21.5H2.5V18" fill="none" stroke="var(--vk-color-accent,currentColor)" stroke-width="1.4" opacity="0.72"/>`;
    case "pill":
      return `<rect x="1" y="2.5" width="22" height="19" rx="9.5" ry="9.5" fill="var(--vk-color-primary,currentColor)" stroke="none" opacity="0.14"/>`;
    case "blob":
      return `<path d="M5.5 3.8C9.6 1.4 16.4 1.8 19.6 5.6c3.2 3.8 2.8 10.6-.8 14.2-3.6 3.6-10.8 3.2-14.4-.6-3.6-3.8-3-13 1.1-15.4z" fill="var(--vk-color-accent,currentColor)" stroke="none" opacity="0.18"/>`;
  }
}

function renderGeometryFrame(dna: IconDna): string {
  switch (dna.geometryFilter) {
    case "hud-corners":
      return `<path d="M2 6V2h4M18 2h4v4M22 18v4h-4M6 22H2v-4" fill="none" stroke="var(--vk-color-accent,currentColor)" stroke-width="1.25" opacity="0.65"/>`;
    case "ink-frame":
      return `<rect x="1.5" y="1.5" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
    case "dashed-accent":
      return `<rect x="2" y="2" width="20" height="20" rx="4" fill="none" stroke="var(--vk-color-accent,currentColor)" stroke-width="1" stroke-dasharray="2.5 2.5" opacity="0.45"/>`;
    case "double-frame":
      return `<rect x="1.2" y="1.2" width="21.6" height="21.6" rx="2" fill="none" stroke="currentColor" stroke-width="1" opacity="0.45"/><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="1" fill="none" stroke="currentColor" stroke-width="0.9" opacity="0.3"/>`;
    default:
      return "";
  }
}

export function renderIconWithDna(
  name: IconName,
  dna: IconDna,
  sizePx = 20,
): string {
  const glyph = GLYPHS[name];
  const size = Math.max(8, Math.round(sizePx));

  if (dna.geometryFilter === "pixel" || dna.dialect === "pixel") {
    const rects = glyph.pixel
      .map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`)
      .join("");
    return wrapSvg(size, "0 0 12 12", `fill="currentColor" stroke="none"`, rects);
  }

  const basePath =
    dna.geometryFilter === "sketch" ? sketchifyPath(glyph.line, name) : glyph.line;
  const scale = dna.scale ?? 0.9;
  const scaleTransform =
    scale === 1
      ? ""
      : `translate(12,12) scale(${fmt(scale)}) translate(-12,-12)`;

  const parts: string[] = [];
  const container = renderContainerMarkup(dna);
  if (container) parts.push(container);
  const frame = renderGeometryFrame(dna);
  if (frame) parts.push(frame);

  const innerParts: string[] = [];

  if (dna.geometryFilter === "iso" || dna.dialect === "iso") {
    innerParts.push(
      `<g transform="translate(12,13.6) scale(0.84,0.6) rotate(-26) translate(-12,-12)" opacity="${fmt(dna.toneOpacity ?? 0.3)}"><path d="${glyph.tone}" fill="var(--vk-color-accent,currentColor)" stroke="none"/></g><g transform="translate(12,10.8) scale(0.84,0.6) rotate(-26) translate(-12,-12)"><path d="${basePath}"/></g>`,
    );
  } else {
    if (dna.offsetLayer === "hard-shadow") {
      innerParts.push(
        `<g transform="translate(1.3,1.3)" opacity="0.28"><path d="${dna.fillMode === "solid" ? glyph.solid : glyph.line}" fill="${dna.fillMode === "solid" ? "currentColor" : "none"}" stroke="${dna.fillMode === "solid" ? "none" : "currentColor"}"/></g>`,
      );
    } else if (dna.offsetLayer === "emboss-dual") {
      innerParts.push(
        `<g transform="translate(-0.6,-0.6)" opacity="0.5"><path d="${glyph.line}" stroke="var(--vk-color-bg,currentColor)"/></g><g transform="translate(0.7,0.8)" opacity="0.3"><path d="${glyph.line}"/></g>`,
      );
    } else if (dna.offsetLayer === "ink-bleed") {
      innerParts.push(
        `<g transform="translate(0.9,0.9)" opacity="0.35"><path d="${glyph.line}" stroke="var(--vk-color-primary,currentColor)"/></g>`,
      );
    } else if (dna.offsetLayer === "glow-halo") {
      innerParts.push(
        `<circle cx="12" cy="12" r="7.5" fill="var(--vk-color-accent,currentColor)" stroke="none" opacity="0.16"/>`,
      );
    }

    if (dna.fillMode === "solid") {
      innerParts.push(`<path d="${glyph.solid}" fill="currentColor" stroke="none"/>`);
    } else {
      if (dna.fillMode === "tint-soft" || dna.fillMode === "tint-mid" || dna.fillMode === "tint-strong" || dna.fillMode === "duotone-accent") {
        const fillOp =
          dna.toneOpacity ??
          (dna.fillMode === "tint-soft"
            ? 0.16
            : dna.fillMode === "tint-mid"
              ? 0.26
              : dna.fillMode === "tint-strong"
                ? 0.36
                : 0.28);
        const toneColor =
          dna.fillMode === "duotone-accent"
            ? "var(--vk-color-accent,currentColor)"
            : "var(--vk-color-primary,currentColor)";
        innerParts.push(
          `<path d="${glyph.tone}" fill="${toneColor}" stroke="none" opacity="${fmt(fillOp)}"/>`,
        );
      }
      const strokeOpacityAttr =
        dna.toneOpacity && dna.fillMode === "none"
          ? ` opacity="${fmt(dna.toneOpacity)}"`
          : "";
      innerParts.push(`<path d="${basePath}"${strokeOpacityAttr}/>`);
    }
  }

  if (dna.accentDot) {
    innerParts.push(
      `<circle cx="19.5" cy="4.5" r="1.6" fill="var(--vk-color-accent,currentColor)" stroke="none"/>`,
    );
  }

  const innerBody = innerParts.join("");
  if (scaleTransform) {
    parts.push(`<g transform="${scaleTransform}">${innerBody}</g>`);
  } else {
    parts.push(innerBody);
  }

  const rootAttrs =
    dna.fillMode === "solid"
      ? `fill="currentColor" stroke="none"`
      : `fill="none" stroke="currentColor" stroke-width="${dna.strokeWidth}" stroke-linecap="${dna.cap}" stroke-linejoin="${dna.join}"`;

  return wrapSvg(size, "0 0 24 24", rootAttrs, parts.join(""));
}

export function buildIconLibrary(slug: string): Record<IconName, string> {
  const kit = resolveStyleKit(slug);
  const library = {} as Record<IconName, string>;
  for (const name of ICON_NAMES) {
    library[name] = renderIconWithDna(name, kit.dna.icon);
  }
  return library;
}
