import * as csstree from "css-tree";
import { parseFragment } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import type { DesignLintResultJson } from "@/db/schema";
import {
  contrastRatio,
  isValidHexColor,
  relativeLuminance,
} from "@/design/contrast";
import type { SanitizedItemReport } from "@/design/sanitize";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import type { DesignPageState, DesignPlatform } from "@/lib/schemas/design";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;

const MAX_HTML_BYTES = 204_800;
const PLACEHOLDER_RE =
  /\b(lorem ipsum|dolor sit amet|judul di sini|teks di sini|placeholder text|sample text here)\b/i;
const INTERACTIVE_SELECTOR_RE =
  /(^|[\s,+>~])(button|a|input|\[role=['"]?button['"]?\]|\.[a-z0-9_-]*(?:btn|button|cta|nav-link)[a-z0-9_-]*)(?=[:.\[#\s,+>~]|$)/i;
const INTERACTIVE_PSEUDO_RE = /:(?:hover|active|focus-visible)\b/i;
const DARK_SURFACE_SELECTOR_RE =
  /(^|[\s,+>~])(body|html|main|\.vk-screen|\.card|section|article|header|nav|\[data-vk-card)(?=[:.\[#\s,+>~\]]|$)/i;

function expandHex6(rawHex: string): string | null {
  const hex = rawHex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return null;
}

function hasPositiveBorderRadius(val: string): boolean {
  const trimmed = val.trim().toLowerCase();
  if (!trimmed || trimmed === "0" || trimmed === "0px" || trimmed === "none") {
    return false;
  }
  if (trimmed.includes("var(")) {
    return false;
  }
  const matches = [...trimmed.matchAll(/(\d+(?:\.\d+)?)(px|rem|em|%)/gi)];
  return matches.some((m) => Number(m[1]) > 0);
}

function hasLightLiteralBackground(val: string): boolean {
  const trimmed = val.trim().toLowerCase();
  if (!trimmed || trimmed.includes("var(")) return false;
  if (/\bwhite\b/i.test(trimmed)) return true;
  const hexMatches = trimmed.match(/#[0-9a-fA-F]{3,6}\b/g);
  if (!hexMatches) return false;
  return hexMatches.some((h) => {
    const hex6 = expandHex6(h);
    return hex6 ? relativeLuminance(hex6) > 0.7 : false;
  });
}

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
  uiStyle?: DesignUiStyleSlug | string | null;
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
  let semanticInteractiveCount = 0;
  let nonSemanticFakeButtons = 0;
  let mobileNavTooMany = 0;
  let mobileSmallTouchTargets = 0;
  let lowContrastPairs = 0;
  let inlineStyleViolations = 0;

  const activeStyleDef = params.uiStyle
    ? resolveDesignUiStyleBySlug(params.uiStyle)
    : null;
  const isZeroRadiusStyle =
    activeStyleDef?.slug === "brutalism" ||
    activeStyleDef?.slug === "pixel-art-8bit";
  const isFlatNoShadowStyle = activeStyleDef?.slug === "flat-design";
  const isForcedDarkStyle = activeStyleDef?.modifiers.forceMode === "dark";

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
        const ariaLabelledBy = getAttr(node, "aria-labelledby")?.trim();
        const type = getAttr(node, "type")?.toLowerCase();
        const isHidden = getAttr(node, "hidden") !== undefined;
        if (
          type !== "hidden" &&
          !isHidden &&
          !aria &&
          !ariaLabelledBy &&
          !insideLabel &&
          !(id && labelForSet.has(id))
        ) {
          inputWithoutLabel += 1;
        }
      }
      if (tag === "button") {
        semanticInteractiveCount += 1;
        const text = getTextContent(node).trim();
        const aria = getAttr(node, "aria-label")?.trim();
        if (!text && !aria) {
          buttonWithoutText += 1;
        }
      }
      if (tag === "input") {
        const inputType = getAttr(node, "type")?.toLowerCase();
        if (inputType === "submit" || inputType === "button") {
          semanticInteractiveCount += 1;
        }
      }
      if (
        tag === "a" &&
        (getAttr(node, "data-vk-target") || getAttr(node, "data-link"))
      ) {
        semanticInteractiveCount += 1;
      }
      if (tag === "div" || tag === "span") {
        const cls = getAttr(node, "class") ?? "";
        const role = getAttr(node, "role")?.toLowerCase();
        if (/\b(?:btn|button)\b/i.test(cls) && role !== "button") {
          nonSemanticFakeButtons += 1;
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
        const colorMatch = /(?:^|;)\s*color\s*:\s*(#[0-9a-fA-F]{3,6})\b/i.exec(
          inlineStyle,
        );
        const bgMatch =
          /(?:^|;)\s*background(?:-color)?\s*:\s*(#[0-9a-fA-F]{3,6})\b/i.exec(
            inlineStyle,
          );
        const fgHex = colorMatch ? expandHex6(colorMatch[1]!) : null;
        const bgHex = bgMatch ? expandHex6(bgMatch[1]!) : null;
        if (
          fgHex &&
          bgHex &&
          isValidHexColor(fgHex) &&
          isValidHexColor(bgHex) &&
          contrastRatio(fgHex, bgHex) < 4.5
        ) {
          lowContrastPairs += 1;
        }

        if (isZeroRadiusStyle) {
          const radiusMatch = /(?:^|;)\s*border-radius\s*:\s*([^;]+)/i.exec(
            inlineStyle,
          );
          if (radiusMatch && hasPositiveBorderRadius(radiusMatch[1]!)) {
            inlineStyleViolations += 1;
          }
        }
        if (isFlatNoShadowStyle) {
          const shadowMatch =
            /(?:^|;)\s*(box-shadow|backdrop-filter|-webkit-backdrop-filter)\s*:\s*([^;]+)/i.exec(
              inlineStyle,
            );
          if (shadowMatch && shadowMatch[2]!.trim().toLowerCase() !== "none") {
            inlineStyleViolations += 1;
          }
        }
        if (
          isForcedDarkStyle &&
          ["main", "section", "article", "header", "nav", "div"].includes(tag)
        ) {
          const bgLiteralMatch =
            /(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i.exec(inlineStyle);
          if (bgLiteralMatch && hasLightLiteralBackground(bgLiteralMatch[1]!)) {
            inlineStyleViolations += 1;
          }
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

  // CSS AST checks: L12 literal colors, L13 spacing not multiple of 4, L14 font-size < 12px,
  // L18 interactive button selectors, and L20 objective UI style anti-pattern compliance.
  let literalColors = 0;
  let non4Spacing = 0;
  let tinyFonts = 0;
  let hasInteractiveButtonPseudo = false;
  let cssStyleViolations = 0;

  try {
    const ast = csstree.parse(params.cssText);
    csstree.walk(ast, {
      visit: "Rule",
      enter(rule) {
        if (rule.prelude.type !== "SelectorList") return;
        const selectors: string[] = [];
        for (const sel of rule.prelude.children) {
          const text = csstree.generate(sel);
          selectors.push(text);
          if (
            INTERACTIVE_PSEUDO_RE.test(text) &&
            INTERACTIVE_SELECTOR_RE.test(text)
          ) {
            hasInteractiveButtonPseudo = true;
          }
        }

        if (isForcedDarkStyle && selectors.some((s) => DARK_SURFACE_SELECTOR_RE.test(s))) {
          csstree.walk(rule.block, {
            visit: "Declaration",
            enter(decl) {
              const prop = decl.property.toLowerCase();
              if (prop === "background" || prop === "background-color") {
                const val = csstree.generate(decl.value);
                if (hasLightLiteralBackground(val)) {
                  cssStyleViolations += 1;
                }
              }
            },
          });
        }
      },
    });

    csstree.walk(ast, {
      visit: "Declaration",
      enter(decl) {
        const prop = decl.property.toLowerCase();
        const val = csstree.generate(decl.value);

        const isShadowOrGradientProp =
          prop === "box-shadow" ||
          prop === "text-shadow" ||
          prop === "backdrop-filter" ||
          prop === "background-image";
        const hexMatches = isShadowOrGradientProp
          ? null
          : val.match(/#[0-9a-fA-F]{3,8}\b|(?:rgba?|hsla?)\(/gi);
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
          const remMatch = /(\d+(?:\.\d+)?)(rem|em)\b/i.exec(val);
          if (
            (pxMatch && Number(pxMatch[1]) < 12) ||
            (remMatch && Number(remMatch[1]) * 16 < 12)
          ) {
            tinyFonts += 1;
          }
        }

        if (isZeroRadiusStyle && prop === "border-radius") {
          if (hasPositiveBorderRadius(val)) {
            cssStyleViolations += 1;
          }
        }

        if (
          isFlatNoShadowStyle &&
          (prop === "box-shadow" ||
            prop === "backdrop-filter" ||
            prop === "-webkit-backdrop-filter")
        ) {
          if (val.trim().toLowerCase() !== "none") {
            cssStyleViolations += 1;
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

  // L18: interactive button contract
  if (semanticInteractiveCount === 0) {
    warnings.push({
      rule: "L18",
      message:
        "Halaman belum memiliki tombol aksi interaktif semantik (<button> atau <a data-link=...>).",
      count: 1,
      hint: 'Tambahkan minimal satu tombol aksi <button type="button|submit"> atau <a href="#" data-link="page_key"> dengan CSS :hover dan :active.',
    });
  }
  if (nonSemanticFakeButtons > 0) {
    warnings.push({
      rule: "L18",
      message: `${nonSemanticFakeButtons} elemen <div>/<span> memakai kelas tombol tanpa elemen interaktif semantik.`,
      count: nonSemanticFakeButtons,
      hint: "Ganti elemen tombol palsu tersebut menjadi <button type=\"button\"> atau <a href=\"#\" data-link=\"page_key\"> agar dapat di-klik, difokus keyboard, dan disimulasikan.",
    });
  }
  if (semanticInteractiveCount > 0 && !hasInteractiveButtonPseudo) {
    warnings.push({
      rule: "L18",
      message:
        params.cssText.trim().length === 0
          ? "Halaman belum menyertakan blok <style> untuk state interaktif tombol (:hover / :active / :focus-visible)."
          : "CSS kustom belum mendefinisikan state interaktif (:hover / :active / :focus-visible) langsung pada selektor tombol atau kontrol aksi.",
      count: 1,
      hint: "Tambahkan aturan :hover, :active, dan :focus-visible pada tombol/kontrol aksi (mis. button:hover, .btn:hover) sesuai button_recipe gaya UI terpilih.",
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

  // L20: objective UI style compliance
  const totalStyleViolations = inlineStyleViolations + cssStyleViolations;
  if (activeStyleDef && totalStyleViolations > 0) {
    const styleMessage = isZeroRadiusStyle
      ? `Ditemukan ${totalStyleViolations} aturan border-radius > 0px yang bertentangan dengan gaya ${activeStyleDef.name}.`
      : isFlatNoShadowStyle
        ? `Ditemukan ${totalStyleViolations} aturan box-shadow/blur yang bertentangan dengan gaya Flat Design.`
        : `Ditemukan ${totalStyleViolations} latar terang eksplisit pada permukaan utama yang bertentangan dengan gaya mode gelap ${activeStyleDef.name}.`;

    warnings.push({
      rule: "L20",
      message: styleMessage,
      count: totalStyleViolations,
      hint: activeStyleDef.antiPatterns.join(" "),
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

