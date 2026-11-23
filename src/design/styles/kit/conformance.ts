import * as csstree from "css-tree";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

export const PILOT_STYLE_SLUGS = [
  "minimalism",
  "neubrutalism",
  "glassmorphism",
  "pixel-art-8bit",
] as const;

export type PilotStyleSlug = (typeof PILOT_STYLE_SLUGS)[number];

export const SHOWCASE_SECTION_IDS = [
  "identitas",
  "tipografi",
  "warna",
  "tombol",
  "form",
  "kartu",
  "navigasi",
  "ikon",
  "grafik",
  "umpan-balik",
  "state",
  "gerak",
  "tabel",
  "crud",
] as const;

export type ShowcaseSectionId = (typeof SHOWCASE_SECTION_IDS)[number];

export interface ShowcaseSectionMeta {
  id: ShowcaseSectionId;
  label: string;
  description: string;
}

export const SHOWCASE_SECTIONS: readonly ShowcaseSectionMeta[] = [
  {
    id: "identitas",
    label: "Identitas",
    description: "Ringkasan gaya, dial energi/ritme/gerak, dan blok khas gaya.",
  },
  {
    id: "tipografi",
    label: "Tipografi",
    description: "Skala huruf display, isi, dan monospace angka tabular.",
  },
  {
    id: "warna",
    label: "Warna",
    description: "Palet aktif fondasi dan rasio kontras WCAG terhitung.",
  },
  {
    id: "tombol",
    label: "Tombol",
    description: "Varian tombol primer, sekunder, ghost, bahaya, muat, dan nonaktif.",
  },
  {
    id: "form",
    label: "Form",
    description: "Input teks, validasi error, pilihan, switch, dan penggeser.",
  },
  {
    id: "kartu",
    label: "Kartu",
    description: "Permukaan standar, datar, dan terangkat sesuai elevasi gaya.",
  },
  {
    id: "navigasi",
    label: "Navigasi",
    description: "Breadcrumb, menu bilah, sidebar, tab radio CSS, akordeon, dan halaman.",
  },
  {
    id: "ikon",
    label: "Ikon",
    description: "Dua puluh empat glif inti sesuai dialek ikon gaya terpilih.",
  },
  {
    id: "grafik",
    label: "Grafik",
    description: "Lima visualisasi data contoh dengan judul pertanyaan dan kontras aman.",
  },
  {
    id: "umpan-balik",
    label: "Umpan Balik",
    description: "Peringatan semantik, badge, chip filter, tooltip, toast, dan dialog.",
  },
  {
    id: "state",
    label: "State",
    description: "Kondisi kosong, memuat, gagal dengan solusi, dan berhasil.",
  },
  {
    id: "gerak",
    label: "Gerak",
    description: "Profil durasi transisi, animasi masuk satu kali, dan mode hemat gerak.",
  },
  {
    id: "tabel",
    label: "Tabel",
    description: "Tabel keputusan operasional dengan pembungkus gulir horizontal.",
  },
  {
    id: "crud",
    label: "Modal CRUD",
    description: "Pola modal tambah, ubah, dan konfirmasi hapus selaras gaya tanpa JavaScript.",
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
] as const;

export const BANNED_TRUST_CLAIMS_RE =
  /(?:\b\d[\d.,]*\s*\+?\s*(?:pengguna|pelanggan|tim|perusahaan|klien|unduhan|bintang|rating|users|customers|teams)\b|\b99[.,]9%\s*(?:uptime|tersedia)?|\bdipercaya oleh\b|\btrusted by\b|\bSOC\s*2\b|\bISO\s*27001\b|\b#1\b|\b4[.,]\d\s*\/\s*5\b)/i;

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

function inspectCssConformance(
  cssText: string,
  _slug: string | undefined,
  violations: string[],
): void {
  if (!cssText.trim()) return;
  try {
    const ast = csstree.parse(cssText);
    let hasReducedMotion = false;
    let reducedMotionDisablesAnimation = false;
    let hasInfiniteLoadingAnimation = false;
    let backdropCount = 0;

    csstree.walk(ast, {
      visit: "Atrule",
      enter(node) {
        if (
          node.name.toLowerCase() === "media" &&
          node.prelude &&
          csstree.generate(node.prelude).includes("prefers-reduced-motion:reduce")
        ) {
          hasReducedMotion = true;
          const blockText = node.block ? csstree.generate(node.block) : "";
          if (blockText.includes("animation:none") && blockText.includes("transition:none")) {
            reducedMotionDisablesAnimation = true;
          }
        }
      },
    });

    csstree.walk(ast, {
      visit: "Rule",
      enter(rule) {
        if (rule.prelude.type !== "SelectorList") return;
        const selectorText = csstree.generate(rule.prelude);
        csstree.walk(rule.block, {
          visit: "Declaration",
          enter(decl) {
            const prop = decl.property.toLowerCase();
            const val = csstree.generate(decl.value).trim();

            if (
              (prop === "transition" || prop === "transition-property") &&
              /\ball\b/i.test(val)
            ) {
              violations.push(`Dilarang memakai transition: all pada "${selectorText}".`);
            }

            if (
              (prop === "animation" || prop === "animation-iteration-count") &&
              /\binfinite\b/i.test(val)
            ) {
              if (/\.vk-spinner|\.vk-btn--loading/.test(selectorText)) {
                hasInfiniteLoadingAnimation = true;
              } else {
                violations.push(
                  `Animasi infinite hanya diizinkan pada indikator loading, bukan "${selectorText}".`,
                );
              }
            }

            if (
              (prop === "backdrop-filter" || prop === "-webkit-backdrop-filter") &&
              val.toLowerCase() !== "none"
            ) {
              backdropCount += 1;
            }
          },
        });
      },
    });

    if (!hasReducedMotion || (hasInfiniteLoadingAnimation && !reducedMotionDisablesAnimation)) {
      violations.push(
        "CSS tidak menyertakan blok @media (prefers-reduced-motion: reduce) yang menonaktifkan animasi.",
      );
    }
    if (backdropCount > 2) {
      violations.push(
        `Dokumen gaya memakai ${backdropCount} deklarasi backdrop-filter (maksimal 2 permukaan).`,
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

  if (input.html.includes(BANNED_EM_DASH) || input.visibleText.includes(BANNED_EM_DASH)) {
    violations.push("Terdapat karakter em dash yang dilarang.");
  }
  if (BANNED_EMOJI_RE.test(input.html) || BANNED_EMOJI_RE.test(input.visibleText)) {
    violations.push("Terdapat karakter emoji yang dilarang.");
  }
  if (BANNED_TRUST_CLAIMS_RE.test(input.visibleText)) {
    violations.push("Terdapat klaim metrik atau testimoni palsu pada teks showcase.");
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
  let hasSignatureBlock = false;
  let fakeButtonCount = 0;

  walkDom(fragment, (el) => {
    const id = getAttr(el, "id");
    if (id) foundIds.add(id);
    if (getAttr(el, "data-vk-showcase-signature") !== undefined) {
      hasSignatureBlock = true;
    }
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
    if (!foundIds.has(`vk-sec-${sectionId}`)) {
      violations.push(`Bagian wajib #vk-sec-${sectionId} belum ada.`);
    }
  }
  if (!hasSignatureBlock) {
    violations.push("Blok khas gaya [data-vk-showcase-signature] belum ditemukan.");
  }
  if (fakeButtonCount > 0) {
    violations.push(`Ditemukan ${fakeButtonCount} elemen div/span memakai kelas tombol.`);
  }

  if (input.cssText) {
    inspectCssConformance(input.cssText, input.slug, violations);
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}

export function assertShowcaseConformance(input: ShowcaseConformanceInput): void {
  const result = checkShowcaseConformance(input);
  if (!result.ok) {
    throw new Error(`Showcase melanggar konformasi: ${result.violations.join(" | ")}`);
  }
}
