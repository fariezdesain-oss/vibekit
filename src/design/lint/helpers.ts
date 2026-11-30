import type { DefaultTreeAdapterTypes } from "parse5";

export type LintNode = DefaultTreeAdapterTypes.Node;
export type LintElement = DefaultTreeAdapterTypes.Element;

export const MAX_HTML_BYTES = 204_800;
export const PLACEHOLDER_RE =
  /\b(lorem ipsum|dolor sit amet|judul di sini|teks di sini|placeholder text|sample text here)\b/i;
export const INTERACTIVE_SELECTOR_RE =
  /(^|[\s,+>~])(button|a|input|\[role=['"]?button['"]?\]|\.[a-z0-9_-]*(?:btn|button|cta|nav-link)[a-z0-9_-]*)(?=[:.\[#\s,+>~]|$)/i;
export const INTERACTIVE_PSEUDO_RE = /:(?:hover|active|focus-visible)\b/i;

export function expandHex6(rawHex: string): string | null {
  const hex = rawHex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(hex)) return hex;
  if (/^#[0-9a-fA-F]{3}$/.test(hex)) {
    return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
  }
  return null;
}

export function hasPositiveBorderRadius(val: string): boolean {
  const trimmed = val.trim().toLowerCase();
  if (!trimmed || trimmed === "0" || trimmed === "0px" || trimmed === "none") {
    return false;
  }
  if (trimmed.includes("var(")) {
    return false;
  }
  if (/^(?:999\d*px|50%|100%)$/.test(trimmed)) {
    return false;
  }
  const matches = [...trimmed.matchAll(/(\d+(?:\.\d+)?)(px|rem|em|%)/gi)];
  return matches.some((m) => Number(m[1]) > 0);
}

export function isElement(node: LintNode): node is LintElement {
  return "tagName" in node;
}

export function getAttr(el: LintElement, name: string): string | undefined {
  return el.attrs.find((a) => a.name.toLowerCase() === name.toLowerCase())
    ?.value;
}

export function getTextContent(node: LintNode): string {
  if (node.nodeName === "#text") {
    return (node as DefaultTreeAdapterTypes.TextNode).value;
  }
  if ("childNodes" in node && Array.isArray(node.childNodes)) {
    return node.childNodes.map(getTextContent).join(" ");
  }
  return "";
}
