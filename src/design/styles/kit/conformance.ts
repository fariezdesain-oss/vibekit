import * as csstree from "css-tree";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

export const SHOWCASE_SECTION_IDS = [
  "foundation",
  "interface",
  "layout",
  "icons",
  "diagram",
  "motion",
] as const;

export type ShowcaseSectionId = (typeof SHOWCASE_SECTION_IDS)[number];

export interface ShowcaseSectionMeta {
  id: ShowcaseSectionId;
  label: string;
  description: string;
}

export const SHOWCASE_SECTIONS: readonly ShowcaseSectionMeta[] = [
  {
    id: "foundation",
    label: "A. Foundation",
    description: "Token warna, tipografi, spasi, radius, dan elevasi bawaan kit.",
  },
  {
    id: "interface",
    label: "B. Interface",
    description: "Tombol, form, kontrol pilihan, tabel, navigasi, tab, akordeon, dan dialog.",
  },
  {
    id: "layout",
    label: "C. Card & Layout",
    description: "Kartu, bento grid, split hero, dan susunan tata letak kit.",
  },
  {
    id: "icons",
    label: "D. Icon & Patterns",
    description: "32 ikon SVG resmi kit beserta pilihan pola latar bawaan.",
  },
  {
    id: "diagram",
    label: "E. Diagram",
    description: "Timeline, hierarki, grafik batang, donat, dan garis.",
  },
  {
    id: "motion",
    label: "F. Motion & Effects",
    description: "Animasi, efek hover, efek teks, permukaan, dan scroll reveal.",
  },
] as const;

export const BANNED_EM_DASH = "\u2014";
export const BANNED_EMOJI_RE = /\p{Extended_Pictographic}/u;

export const BANNED_CTAS = [
  "Mulai Sekarang",
  "Pelajari Lebih Lanjut",
  "Pelajari Selengkapnya",
  "Coba Gratis",
  "Daftar Gratis",
  "Get Started",
  "Learn More",
  "Sign Up Free",
  "Try For Free",
] as const;

export const BANNED_BUZZWORDS = [
  "revolusioner",
  "canggih",
  "mulus",
  "seamless",
  "stunning",
  "terdepan",
  "next-gen",
  "game-changing",
  "all-in-one",
  "unlock",
  "elevate",
  "empower",
  "delve",
  "cutting-edge",
  "revolutionary",
  "effortless",
  "ultimate",
  "terbaik di kelasnya",
] as const;

export const BANNED_TRUST_CLAIMS_RE =
  /(?:\b(?:\d[\d.,]*[KkMm]\+|\d{1,3}(?:[.,]\d{3})+\+)\s*(?:pengguna|pelanggan|tim|perusahaan|klien|unduhan|users|customers|teams)\b|\b99[.,]9%\s*(?:uptime|tersedia)?|\bdipercaya oleh\b|\btrusted by\b|(?:^|[\s(])#1\s+(?:platform|app|choice|rated|aplikasi|pilihan|terbaik)\b)/i;

export const BANNED_COMPLIANCE_CLAIMS_RE =
  /\b(?:SOC\s*2|ISO\s*27001|HIPAA|GDPR\s+compliant)\b/i;

export const BANNED_MARKETING_METRIC_CLAIMS_RE =
  /(?:\b\d[\d.,]*\s*\+?\s*(?:pengguna|pelanggan|tim|perusahaan|klien|unduhan|bintang|rating|users|customers|teams)\b|\b4[.,]\d\s*\/\s*5\b)/i;

export const BANNED_FILLER_DATA_RE =
  /(?:\b(?:john\s+doe|jane\s+doe|sarah\s+chen|acme\s+corp)\b|johndoe@example\.com|jane@example\.com|foo@bar\.com|let['\u2019]s\s+build\s+something)/i;

export interface ShowcaseConformanceInput {
  html: string;
  visibleText: string;
  cssText?: string;
  slug?: string;
}

export interface ShowcaseConformanceResult {
  ok: boolean;
  violations: string[];
}

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | undefined {
  return el.attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())?.value;
}

function walkDom(node: Node, visit: (el: Element) => void): void {
  if (isElement(node)) {
    visit(node);
  }
  if ("childNodes" in node && Array.isArray(node.childNodes)) {
    for (const child of node.childNodes) {
      walkDom(child, visit);
    }
  }
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function inspectCssConformance(cssText: string, violations: string[]): void {
  if (!cssText.trim()) return;
  try {
    const ast = csstree.parse(cssText);
    let hasReducedMotion = false;

    csstree.walk(ast, {
      visit: "Atrule",
      enter(node) {
        if (
          node.name.toLowerCase() === "media" &&
          node.prelude &&
          csstree.generate(node.prelude).includes("prefers-reduced-motion:reduce")
        ) {
          hasReducedMotion = true;
        }
      },
    });

    if (!hasReducedMotion) {
      violations.push(
        "CSS tidak menyertakan blok @media (prefers-reduced-motion: reduce).",
      );
    }
  } catch {
    violations.push("CSS tidak dapat di-parse dengan valid oleh css-tree.");
  }
}

export function checkShowcaseConformance(
  input: ShowcaseConformanceInput,
): ShowcaseConformanceResult {
  const violations: string[] = [];

  if (
    input.html.includes(BANNED_EM_DASH) ||
    input.visibleText.includes(BANNED_EM_DASH)
  ) {
    violations.push("Terdapat karakter em dash yang dilarang.");
  }
  if (
    BANNED_EMOJI_RE.test(input.html) ||
    BANNED_EMOJI_RE.test(input.visibleText)
  ) {
    violations.push("Terdapat karakter emoji yang dilarang.");
  }
  if (
    BANNED_TRUST_CLAIMS_RE.test(input.visibleText) ||
    BANNED_COMPLIANCE_CLAIMS_RE.test(input.visibleText)
  ) {
    violations.push(
      "Terdapat klaim metrik atau testimoni palsu pada teks showcase.",
    );
  }

  for (const cta of BANNED_CTAS) {
    const re = new RegExp(`\\b${escapeRegExp(cta)}\\b`, "i");
    if (re.test(input.visibleText)) {
      violations.push(`CTA generik terlarang ditemukan: "${cta}".`);
    }
  }

  for (const word of BANNED_BUZZWORDS) {
    const re = new RegExp(`\\b${escapeRegExp(word)}\\b`, "i");
    if (re.test(input.visibleText)) {
      violations.push(`Buzzword terlarang ditemukan: "${word}".`);
    }
  }

  const fragment = parseFragment(input.html);
  const foundIds = new Set<string>();
  let fakeButtonCount = 0;

  walkDom(fragment, (el) => {
    const id = getAttr(el, "id");
    if (id) foundIds.add(id);
    const tag = el.tagName.toLowerCase();
    if (tag === "div" || tag === "span") {
      const cls = getAttr(el, "class") ?? "";
      const role = getAttr(el, "role")?.toLowerCase();
      if (/\b(?:vk-btn|btn|button)\b/i.test(cls) && role !== "button") {
        fakeButtonCount += 1;
      }
    }
  });

  for (const sectionId of SHOWCASE_SECTION_IDS) {
    if (!foundIds.has(sectionId) && !foundIds.has(`vk-sec-${sectionId}`)) {
      violations.push(`Bagian wajib #${sectionId} belum ada.`);
    }
  }
  if (fakeButtonCount > 0) {
    violations.push(
      `Ditemukan ${fakeButtonCount} elemen div/span memakai kelas tombol.`,
    );
  }

  if (input.cssText) {
    inspectCssConformance(input.cssText, violations);
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}

export function assertShowcaseConformance(
  input: ShowcaseConformanceInput,
): void {
  const result = checkShowcaseConformance(input);
  if (!result.ok) {
    throw new Error(
      `Showcase melanggar konformasi: ${result.violations.join(" | ")}`,
    );
  }
}
