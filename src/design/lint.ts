import * as csstree from "css-tree";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import type { DesignLintResultJson } from "@/db/schema";
import { contrastRatio, isValidHexColor } from "@/design/contrast";
import type { SanitizedItemReport } from "@/design/sanitize";
import type { DesignPageState, DesignPlatform } from "@/lib/schemas/design";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const MAX_HTML_BYTES = 204_800;
const PLACEHOLDER_RE =
  /\b(lorem ipsum|dolor sit amet|judul di sini|teks di sini|placeholder text|sample text here)\b/i;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | undefined {
  return el.attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())
    ?.value;
}

function getTextContent(node: Node): string {
  if (node.nodeName === "#text") {
    return (node as DefaultTreeAdapterTypes.TextNode).value;
  }
  if ("childNodes" in node && Array.isArray(node.childNodes)) {
    return node.childNodes.map(getTextContent).join(" ");
  }
  return "";
}

export function lintDesignPage(params: {
  html: string;
  cssText: string;
  visibleText: string;
  plannedStates: readonly DesignPageState[];
  platform: DesignPlatform;
  sanitized: readonly SanitizedItemReport[];
}): DesignLintResultJson {
  const errors: DesignLintResultJson["errors"] = [];
  const warnings: DesignLintResultJson["warnings"] = [];
  const info: NonNullable<DesignLintResultJson["info"]> = [];

  const bytes = Buffer.byteLength(params.html, "utf8");
  if (bytes > MAX_HTML_BYTES) {
    errors.push({
      rule: "L01",
      message: `Ukuran HTML (${bytes} byte) melebihi batas 200 KB.`,
      count: 1,
      hint: "Ringkas markup atau SVG inline agar total HTML ≤ 200 KB.",
    });
  }
  if (params.visibleText.trim().length < 50) {
    errors.push({
      rule: "L01",
      message: "Isi teks terlihat terlalu sedikit (< 50 karakter).",
      count: 1,
      hint: "Wujudkan seluruh sections dengan teks nyata sesuai PRD.",
    });
  }

  const fragment = parseFragment(params.html);
  const headings: number[] = [];
  const foundStates = new Set<string>();
  const labelForSet = new Set<string>();
  let imgWithoutAlt = 0;
  let inputWithoutLabel = 0;
  let buttonWithoutText = 0;
  let mobileNavTooMany = 0;
  let mobileSmallTouchTargets = 0;
  let lowContrastPairs = 0;

  const collectLabels = (node: Node) => {
    if (isElement(node) && node.tagName.toLowerCase() === "label") {
      const f = getAttr(node, "for");
      if (f) labelForSet.add(f);
    }
    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      node.childNodes.forEach(collectLabels);
    }
  };
  collectLabels(fragment);

  const walk = (node: Node, insideLabel = false) => {
    if (isElement(node)) {
      const tag = node.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) {
        headings.push(Number(tag[1]));
      }
      const dataState = getAttr(node, "data-state");
      if (dataState) {
        foundStates.add(dataState.trim().toLowerCase());
      }
      if (tag === "img" && !getAttr(node, "alt")?.trim()) {
        imgWithoutAlt += 1;
      }
      if (tag === "input" || tag === "textarea" || tag === "select") {
        const id = getAttr(node, "id");
        const aria = getAttr(node, "aria-label")?.trim();
        const type = getAttr(node, "type")?.toLowerCase();
        if (
          type !== "hidden" &&
          !aria &&
          !insideLabel &&
          !(id && labelForSet.has(id))
        ) {
          inputWithoutLabel += 1;
        }
      }
      if (tag === "button") {
        const text = getTextContent(node).trim();
        const aria = getAttr(node, "aria-label")?.trim();
        if (!text && !aria) {
          buttonWithoutText += 1;
        }
      }
      if (params.platform === "mobile") {
        const cls = getAttr(node, "class") ?? "";
        if (tag === "nav" && cls.includes("vk-bottom-nav")) {
          const itemCount = node.childNodes.filter(
            (c) =>
              isElement(c) &&
              ["a", "button", "li"].includes(c.tagName.toLowerCase()),
          ).length;
          if (itemCount > 5) mobileNavTooMany += 1;
        }
        if (tag === "button" || tag === "a") {
          const style = getAttr(node, "style") ?? "";
          const heightMatch = /(?:^|;)\s*(?:min-)?height\s*:\s*(\d+)px/i.exec(
            style,
          );
          if (heightMatch && Number(heightMatch[1]) < 44) {
            mobileSmallTouchTargets += 1;
          }
        }
      }

      const inlineStyle = getAttr(node, "style") ?? "";
      if (inlineStyle) {
        const colorMatch = /(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{6})\b/i.exec(
          inlineStyle,
        );
        const bgMatch =
          /(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{6})\b/i.exec(
            inlineStyle,
          );
        if (
          colorMatch &&
          bgMatch &&
          isValidHexColor(colorMatch[1]!) &&
          isValidHexColor(bgMatch[1]!) &&
          contrastRatio(colorMatch[1]!, bgMatch[1]!) < 4.5
        ) {
          lowContrastPairs += 1;
        }
      }

      const nextInsideLabel = insideLabel || tag === "label";
      node.childNodes.forEach((c) => walk(c, nextInsideLabel));
      return;
    }

    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      node.childNodes.forEach((c) => walk(c, insideLabel));
    }
  };
  walk(fragment);

  // L10: exactly one h1 & no skipped heading levels
  const h1Count = headings.filter((h) => h === 1).length;
  let skippedLevel = false;
  for (let i = 1; i < headings.length; i += 1) {
    if (headings[i]! - headings[i - 1]! > 1) {
      skippedLevel = true;
      break;
    }
  }
  if (h1Count !== 1 || skippedLevel) {
    warnings.push({
      rule: "L10",
      message:
        h1Count !== 1
          ? `Ditemukan ${h1Count} elemen <h1> (seharusnya tepat satu).`
          : "Urutan level heading melompat (mis. h1 langsung ke h3).",
      count: 1,
      hint: "Gunakan tepat satu <h1> untuk judul utama dan urutkan heading h1 → h2 → h3.",
    });
  }

  // L11: placeholder copy
  if (PLACEHOLDER_RE.test(params.visibleText)) {
    warnings.push({
      rule: "L11",
      message: "Terdeteksi teks placeholder generik (seperti lorem ipsum).",
      count: 1,
      hint: "Ganti semua placeholder dengan teks nyata sesuai konteks PRD.",
    });
  }

  // CSS AST checks: L12 literal colors, L13 spacing not multiple of 4, L14 font-size < 12px
  let literalColors = 0;
  let non4Spacing = 0;
  let tinyFonts = 0;

  try {
    const ast = csstree.parse(params.cssText);
    csstree.walk(ast, {
      visit: "Declaration",
      enter(decl) {
        const prop = decl.property.toLowerCase();
        const val = csstree.generate(decl.value);

        const hexMatches = val.match(/#[0-9a-fA-F]{3,8}\b|rgba?\(/gi);
        if (hexMatches) {
          literalColors += hexMatches.length;
        }

        if (
          prop.startsWith("padding") ||
          prop.startsWith("margin") ||
          prop === "gap" ||
          prop === "row-gap" ||
          prop === "column-gap"
        ) {
          const pxMatches = [...val.matchAll(/(\d+(?:\.\d+)?)px/gi)];
          for (const m of pxMatches) {
            const num = Number(m[1]);
            if (num > 2 && num % 4 !== 0) {
              non4Spacing += 1;
            }
          }
        }

        if (prop === "font-size") {
          const pxMatch = /(\d+(?:\.\d+)?)px/i.exec(val);
          if (pxMatch && Number(pxMatch[1]) < 12) {
            tinyFonts += 1;
          }
        }
      },
    });
  } catch {
    // ignore unparseable css edge cases
  }

  if (literalColors > 3) {
    warnings.push({
      rule: "L12",
      message: `${literalColors} warna literal (hex/rgb) dipakai di luar token --vk-*.`,
      count: literalColors,
      hint: "Gunakan variabel var(--vk-color-*) agar konsisten dengan fondasi desain.",
    });
  }
  if (non4Spacing > 5) {
    warnings.push({
      rule: "L13",
      message: `${non4Spacing} nilai jarak (padding/margin/gap) bukan kelipatan 4px.`,
      count: non4Spacing,
      hint: "Pakai var(--vk-space-1..8) untuk jarak kelipatan 4px.",
    });
  }
  if (tinyFonts > 0) {
    warnings.push({
      rule: "L14",
      message: `${tinyFonts} aturan font-size lebih kecil dari 12px.`,
      count: tinyFonts,
      hint: "Gunakan minimal var(--vk-text-xs) (12px) untuk label dan var(--vk-text-sm) (14px) untuk isi.",
    });
  }

  // L15: planned states missing [data-state]
  for (const state of params.plannedStates) {
    if (!foundStates.has(state)) {
      warnings.push({
        rule: "L15",
        message: `State '${state}' pada rencana belum ditemukan sebagai [data-state="${state}"].`,
        count: 1,
        hint: `Tambahkan blok UI dengan atribut data-state="${state}".`,
      });
    }
  }

  // L16: accessibility basics
  const a11yCount = imgWithoutAlt + inputWithoutLabel + buttonWithoutText;
  if (a11yCount > 0) {
    warnings.push({
      rule: "L16",
      message: `${a11yCount} elemen belum memenuhi aksesibilitas dasar (alt/label/teks tombol).`,
      count: a11yCount,
      hint: "Lengkapi alt pada <img>, <label>/aria-label pada input, dan teks/aria-label pada <button>.",
    });
  }

  // L17: mobile checks
  if (mobileNavTooMany > 0 || mobileSmallTouchTargets > 0) {
    warnings.push({
      rule: "L17",
      message: "Pelanggaran aturan Mobile (navigasi bawah > 5 item atau target sentuh < 44px).",
      count: mobileNavTooMany + mobileSmallTouchTargets,
      hint: "Batasi navigasi bawah maks. 5 item dan pastikan tinggi tombol/tautan minimal 44px.",
    });
  }

  // L19: contrast
  if (lowContrastPairs > 0) {
    warnings.push({
      rule: "L19",
      message: `${lowContrastPairs} pasangan color/background memiliki kontras < 4.5:1.`,
      count: lowContrastPairs,
      hint: "Gunakan pasangan token var(--vk-color-text) di atas var(--vk-color-surface) atau var(--vk-color-primary-contrast) di atas var(--vk-color-primary).",
    });
  }

  // L21: info for sanitized items
  if (params.sanitized.length > 0) {
    const totalRemoved = params.sanitized.reduce((acc, s) => acc + s.count, 0);
    info.push({
      rule: "L21",
      message: `${totalRemoved} elemen/atribut/sumber eksternal dibersihkan oleh sanitizer.`,
      count: totalRemoved,
      hint: "Hindari skrip, atribut on*, dan URL eksternal sesuai kontrak HTML.",
    });
  }

  return {
    errors: errors.slice(0, 20),
    warnings: warnings.slice(0, 20),
    info: info.slice(0, 20),
  };
}

