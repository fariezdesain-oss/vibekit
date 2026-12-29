import * as csstree from "css-tree";
import { parse, parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";
import { SAFE_VK_ASSET_URI_RE } from "@/core/design-media";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
type ChildNode = DefaultTreeAdapterTypes.ChildNode;
type ParentNode = DefaultTreeAdapterTypes.ParentNode;

export interface SanitizedItemReport {
  removed: string;
  count: number;
}

export interface SanitizeHtmlResult {
  html: string;
  cssText: string;
  visibleText: string;
  sanitized: SanitizedItemReport[];
}

const ALLOWED_TAGS = new Set([
  "style",
  "div",
  "span",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "footer",
  "main",
  "nav",
  "section",
  "article",
  "aside",
  "ul",
  "ol",
  "li",
  "dl",
  "dt",
  "dd",
  "a",
  "button",
  "form",
  "label",
  "input",
  "textarea",
  "select",
  "option",
  "fieldset",
  "legend",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "caption",
  "img",
  "figure",
  "figcaption",
  "strong",
  "em",
  "b",
  "i",
  "small",
  "code",
  "pre",
  "hr",
  "br",
  "blockquote",
  "time",
  "badge",
  "progress",
  "meter",
  "details",
  "summary",
  "svg",
  "path",
  "circle",
  "ellipse",
  "rect",
  "line",
  "polyline",
  "polygon",
  "g",
  "defs",
  "lineargradient",
  "radialgradient",
  "stop",
  "clippath",
  "mask",
  "text",
  "tspan",
  "title",
  "use",
]);

const FORBIDDEN_DROP_SUBTREE_TAGS = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "base",
  "meta",
  "link",
  "noscript",
  "template",
]);

const ALLOWED_GLOBAL_ATTRS = new Set([
  "class",
  "id",
  "style",
  "role",
  "title",
  "tabindex",
  "hidden",
  "dir",
  "lang",
]);

const ALLOWED_TAG_ATTRS: Record<string, Set<string>> = {
  a: new Set(["href", "rel"]),
  img: new Set(["src", "alt", "width", "height"]),
  button: new Set(["type", "disabled", "name", "value"]),
  input: new Set([
    "type",
    "name",
    "value",
    "placeholder",
    "checked",
    "disabled",
    "readonly",
    "required",
    "min",
    "max",
    "step",
    "maxlength",
  ]),
  textarea: new Set([
    "name",
    "placeholder",
    "rows",
    "cols",
    "disabled",
    "readonly",
    "required",
  ]),
  select: new Set(["name", "disabled", "multiple", "required"]),
  option: new Set(["value", "selected", "disabled"]),
  label: new Set(["for"]),
  th: new Set(["colspan", "rowspan", "scope"]),
  td: new Set(["colspan", "rowspan"]),
  svg: new Set([
    "viewbox",
    "width",
    "height",
    "preserveaspectratio",
    "fill",
    "fill-opacity",
    "fill-rule",
    "clip-rule",
    "stroke",
    "stroke-opacity",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "xmlns",
  ]),
  use: new Set(["href", "x", "y", "width", "height"]),
  path: new Set([
    "d",
    "fill",
    "fill-opacity",
    "fill-rule",
    "clip-rule",
    "stroke",
    "stroke-opacity",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-dasharray",
    "opacity",
    "transform",
    "clip-path",
    "mask",
  ]),
  circle: new Set(["cx", "cy", "r", "fill", "fill-opacity", "stroke", "stroke-opacity", "stroke-width", "stroke-dasharray", "opacity", "transform", "clip-path", "mask"]),
  ellipse: new Set(["cx", "cy", "rx", "ry", "fill", "fill-opacity", "stroke", "stroke-opacity", "stroke-width", "stroke-dasharray", "opacity", "transform", "clip-path", "mask"]),
  rect: new Set(["x", "y", "width", "height", "rx", "ry", "fill", "fill-opacity", "stroke", "stroke-opacity", "stroke-width", "stroke-dasharray", "opacity", "transform", "clip-path", "mask"]),
  line: new Set(["x1", "y1", "x2", "y2", "stroke", "stroke-opacity", "stroke-width", "stroke-linecap", "stroke-dasharray", "opacity"]),
  polyline: new Set(["points", "fill", "fill-opacity", "fill-rule", "clip-rule", "stroke", "stroke-opacity", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "transform", "clip-path", "mask"]),
  polygon: new Set(["points", "fill", "fill-opacity", "fill-rule", "clip-rule", "stroke", "stroke-opacity", "stroke-width", "stroke-linejoin", "stroke-dasharray", "opacity", "transform", "clip-path", "mask"]),
  g: new Set(["fill", "fill-opacity", "fill-rule", "clip-rule", "stroke", "stroke-opacity", "transform", "opacity", "clip-path", "mask"]),
  defs: new Set(),
  lineargradient: new Set(["id", "x1", "y1", "x2", "y2", "gradientunits"]),
  radialgradient: new Set(["id", "cx", "cy", "r", "fx", "fy", "gradientunits"]),
  stop: new Set(["offset", "stop-color", "stop-opacity"]),
  clippath: new Set(["id", "clippathunits"]),
  mask: new Set(["id", "x", "y", "width", "height", "maskunits"]),
  text: new Set([
    "x",
    "y",
    "dx",
    "dy",
    "text-anchor",
    "dominant-baseline",
    "font-size",
    "font-weight",
    "font-family",
    "letter-spacing",
    "fill",
    "stroke",
    "stroke-width",
    "opacity",
    "transform",
  ]),
  tspan: new Set(["x", "y", "dx", "dy", "fill", "font-size", "font-weight", "opacity"]),
  progress: new Set(["value", "max"]),
  meter: new Set(["value", "min", "max", "low", "high", "optimum"]),
};

const SAFE_LOCAL_SVG_USE_HREF_RE = /^#[A-Za-z_][A-Za-z0-9_.:-]*$/;

function recordRemoval(counts: Map<string, number>, key: string) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function isSafeSvgPaintValue(rawVal: string): {
  ok: boolean;
  isExternalUrl: boolean;
} {
  const val = rawVal.trim();
  if (!val) return { ok: false, isExternalUrl: false };
  if (/^\s*url\s*\(/i.test(val)) {
    const isLocalFragment = /^url\(\s*['"]?#[a-zA-Z0-9_-]+['"]?\s*\)$/i.test(val);
    return { ok: isLocalFragment, isExternalUrl: !isLocalFragment };
  }
  if (
    /(?:url|src|image|image-set|-webkit-image-set|-moz-image-set|expression)\s*\(|(?:javascript|vbscript|data|https?):|\/\//i.test(
      val,
    )
  ) {
    return { ok: false, isExternalUrl: true };
  }
  return { ok: true, isExternalUrl: false };
}

/**
 * Extracts internal route/anchor destinations for dummy link/form previewing
 * while stripping external origins and dangerous script protocols.
 */
function extractSafeDesignTarget(rawValue: string): string | null {
  const trimmed = rawValue.trim();
  if (!trimmed || trimmed === "#") return null;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  if (/^(\/\/|https?:)/i.test(trimmed)) {
    return null;
  }
  return trimmed.slice(0, 160);
}

function isSafeDataUri(val: string): boolean {
  const normalized = val.trim().toLowerCase();
  return /^data:image\/(png|jpeg|webp|gif)[;,]/.test(normalized);
}

function isSafeAssetOrDataUri(val: string): boolean {
  return isSafeDataUri(val) || SAFE_VK_ASSET_URI_RE.test(val.trim());
}

const SAFE_CSS_FRAGMENT_PROPS = new Set([
  "filter",
  "clip-path",
  "mask",
  "-webkit-mask",
  "mask-image",
  "-webkit-mask-image",
]);
const SAFE_LOCAL_FRAGMENT_RE = /^#[A-Za-z_][A-Za-z0-9_-]{0,63}$/;

function isSafeCssUrlTarget(val: string, allowLocalFragment: boolean): boolean {
  if (isSafeAssetOrDataUri(val)) return true;
  return allowLocalFragment && SAFE_LOCAL_FRAGMENT_RE.test(val.trim());
}

const ALLOWED_CSS_ATRULES = new Set([
  "media",
  "supports",
  "keyframes",
  "-webkit-keyframes",
  "layer",
  "container",
  "page",
]);

function decodeCssEscapes(input: string): string {
  return input
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) {
        return "";
      }
      return String.fromCodePoint(code);
    })
    .replace(/\\([^\da-fA-F\r\n])/g, "$1");
}

const IMAGE_SET_FUNCTIONS = new Set([
  "image-set",
  "-webkit-image-set",
  "-moz-image-set",
]);
const DIRECT_URL_FUNCTIONS = new Set(["url", "src", "image"]);

function extractSingleSafeUrlTarget(
  fnNode: csstree.FunctionNode,
  allowLocalFragment = false,
): string | null {
  let target: string | null = null;
  for (const child of fnNode.children) {
    if (child.type === "WhiteSpace") {
      continue;
    }
    if (child.type === "String" || child.type === "Url") {
      if (target !== null) {
        return null;
      }
      target = decodeCssEscapes(child.value).trim();
      continue;
    }
    return null;
  }
  if (!target || !isSafeCssUrlTarget(target, allowLocalFragment)) {
    return null;
  }
  return target;
}

function isSafeTypeDescriptor(fnNode: csstree.FunctionNode): boolean {
  let stringCount = 0;
  for (const child of fnNode.children) {
    if (child.type === "WhiteSpace") continue;
    if (child.type === "String") {
      stringCount += 1;
      const mime = decodeCssEscapes(child.value).trim().toLowerCase();
      if (!/^image\/[a-z0-9.+-]+$/i.test(mime)) return false;
      continue;
    }
    return false;
  }
  return stringCount === 1;
}

function isSafeImageSetFunction(fnNode: csstree.FunctionNode): boolean {
  let candidateCount = 0;
  for (const child of fnNode.children) {
    if (
      child.type === "WhiteSpace" ||
      child.type === "Operator" ||
      child.type === "Dimension" ||
      child.type === "Number"
    ) {
      continue;
    }
    if (child.type === "String" || child.type === "Url") {
      const target = decodeCssEscapes(child.value).trim();
      if (!isSafeAssetOrDataUri(target)) {
        return false;
      }
      candidateCount += 1;
      continue;
    }
    if (child.type === "Function") {
      const childName = decodeCssEscapes(child.name).toLowerCase();
      if (childName === "type") {
        if (!isSafeTypeDescriptor(child)) return false;
        continue;
      }
      if (DIRECT_URL_FUNCTIONS.has(childName)) {
        if (!extractSingleSafeUrlTarget(child)) return false;
        candidateCount += 1;
        continue;
      }
      if (IMAGE_SET_FUNCTIONS.has(childName)) {
        if (!isSafeImageSetFunction(child)) return false;
        candidateCount += 1;
        continue;
      }
      return false;
    }
    return false;
  }
  return candidateCount > 0;
}

function sanitizeOrRejectCssValue(
  root: csstree.CssNode,
  counts: Map<string, number>,
  prefix: string,
  depth = 0,
  allowLocalFragment = false,
): boolean {
  let unsafe = false;
  const checkWalk: csstree.WalkOptionsNoVisit = {
    enter(valNode, valItem, valList) {
      if (valNode.type === "Function") {
        const fnName = decodeCssEscapes(valNode.name).toLowerCase();
        if (fnName === "expression") {
          recordRemoval(counts, `${prefix}expression()`);
          unsafe = true;
          return csstree.walk.break;
        }
        if (IMAGE_SET_FUNCTIONS.has(fnName)) {
          if (!isSafeImageSetFunction(valNode)) {
            recordRemoval(counts, `${prefix}external-url`);
            unsafe = true;
            return csstree.walk.break;
          }
          return csstree.walk.skip;
        }
        if (DIRECT_URL_FUNCTIONS.has(fnName)) {
          if (!extractSingleSafeUrlTarget(valNode, allowLocalFragment)) {
            recordRemoval(counts, `${prefix}external-url`);
            if (depth === 0 && fnName === "url" && valList && valItem) {
              valList.replace(
                valItem,
                valList.createItem({ type: "Identifier", name: "none" }),
              );
              return csstree.walk.skip;
            }
            unsafe = true;
            return csstree.walk.break;
          }
          return csstree.walk.skip;
        }
      }

      if (valNode.type === "Url") {
        const decodedUrl = decodeCssEscapes(valNode.value).trim();
        if (!isSafeCssUrlTarget(decodedUrl, allowLocalFragment)) {
          recordRemoval(counts, `${prefix}external-url`);
          if (depth === 0 && valList && valItem) {
            valList.replace(
              valItem,
              valList.createItem({ type: "Identifier", name: "none" }),
            );
          } else {
            unsafe = true;
            return csstree.walk.break;
          }
        }
      }

      if (valNode.type === "Raw") {
        const rawText = valNode.value.trim();
        if (!rawText) {
          return;
        }
        if (depth >= 5) {
          recordRemoval(counts, `${prefix}unsafe-raw-css`);
          unsafe = true;
          return csstree.walk.break;
        }
        try {
          const parsedRaw = csstree.parse(rawText, {
            context: "value",
            onParseError: (err) => {
              throw err;
            },
          });
          if (sanitizeOrRejectCssValue(parsedRaw, counts, prefix, depth + 1)) {
            unsafe = true;
            return csstree.walk.break;
          }
        } catch {
          recordRemoval(counts, `${prefix}unsafe-raw-css`);
          unsafe = true;
          return csstree.walk.break;
        }
      }
    },
  };
  csstree.walk(root, checkWalk);
  return unsafe;
}

function sanitizeCssAst(
  ast: csstree.CssNode,
  counts: Map<string, number>,
  prefix: string,
): void {
  const outerWalk: csstree.WalkOptionsNoVisit = {
    enter(node, item, list) {
      if (node.type === "Raw") {
        recordRemoval(counts, `${prefix}unsafe-raw-css`);
        if (list && item) {
          list.remove(item);
        }
        return csstree.walk.skip;
      }

      if (node.type === "Atrule") {
        const name = decodeCssEscapes(node.name).toLowerCase();
        if (!ALLOWED_CSS_ATRULES.has(name)) {
          recordRemoval(counts, name === "import" ? "@import" : `@${name}`);
          if (list && item) {
            list.remove(item);
          }
          return csstree.walk.skip;
        }
        if (node.prelude && sanitizeOrRejectCssValue(node.prelude, counts, prefix)) {
          if (list && item) {
            list.remove(item);
          }
          return csstree.walk.skip;
        }
        return;
      }

      if (node.type === "Declaration") {
        const prop = decodeCssEscapes(node.property).toLowerCase();
        if (
          prop === "behavior" ||
          prop === "-moz-binding" ||
          prop === "-webkit-binding"
        ) {
          recordRemoval(counts, `${prefix}behavior`);
          if (list && item) {
            list.remove(item);
          }
          return csstree.walk.skip;
        }

        const allowLocalFragment = SAFE_CSS_FRAGMENT_PROPS.has(prop);
        if (sanitizeOrRejectCssValue(node.value, counts, prefix, 0, allowLocalFragment)) {
          if (list && item) {
            list.remove(item);
          }
        }
        return csstree.walk.skip;
      }
    },
  };
  csstree.walk(ast, outerWalk);
}

export function sanitizeCssText(
  rawCss: string,
  counts: Map<string, number>,
): string {
  try {
    const ast = csstree.parse(rawCss, {
      parseAtrulePrelude: true,
      onParseError: (err) => {
        throw err;
      },
    });
    sanitizeCssAst(ast, counts, "");
    return csstree.generate(ast).replaceAll("<", "\\3c ");
  } catch {
    recordRemoval(counts, "invalid-css");
    return "";
  }
}

function sanitizeInlineStyle(
  rawStyle: string,
  counts: Map<string, number>,
): string {
  const trimmed = rawStyle.trim();
  if (!trimmed) return "";
  try {
    const ast = csstree.parse(trimmed, {
      context: "declarationList",
      onParseError: (err) => {
        throw err;
      },
    });
    sanitizeCssAst(ast, counts, "style-");
    return csstree.generate(ast).replaceAll("<", "\\3c ").trim();
  } catch {
    recordRemoval(counts, "style-invalid-css");
    return "";
  }
}

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function extractBodyAndHeadStyles(rawHtml: string): ParentNode {
  if (/<html[\s>]|<body[\s>]/i.test(rawHtml)) {
    const doc = parse(rawHtml);
    const styles: ChildNode[] = [];
    let bodyNode: Element | null = null;

    const visit = (node: Node) => {
      if (isElement(node)) {
        if (node.tagName === "body") {
          bodyNode = node;
          return;
        }
        if (node.tagName === "style") {
          styles.push(node);
          return;
        }
      }
      if ("childNodes" in node && Array.isArray(node.childNodes)) {
        for (const child of node.childNodes) {
          visit(child);
        }
      }
    };
    visit(doc);

    const fragment = parseFragment("");
    if (bodyNode) {
      const bodyChildren = (bodyNode as Element).childNodes ?? [];
      fragment.childNodes = [...styles, ...bodyChildren];
      return fragment;
    }
  }
  return parseFragment(rawHtml);
}

export function sanitizeDesignHtml(rawHtml: string): SanitizeHtmlResult {
  const counts = new Map<string, number>();
  const fragment = extractBodyAndHeadStyles(rawHtml);
  const collectedCss: string[] = [];
  const textParts: string[] = [];
  let vkCounter = 0;

  function cleanChildren(parent: ParentNode) {
    const nextChildren: ChildNode[] = [];
    for (const child of parent.childNodes) {
      if (child.nodeName === "#comment") {
        continue;
      }
      if (child.nodeName === "#text") {
        const textVal = (child as DefaultTreeAdapterTypes.TextNode).value;
        if (textVal.trim()) {
          textParts.push(textVal.trim());
        }
        nextChildren.push(child);
        continue;
      }

      if (!isElement(child)) {
        continue;
      }

      const tag = child.tagName.toLowerCase();
      if (FORBIDDEN_DROP_SUBTREE_TAGS.has(tag)) {
        recordRemoval(counts, `<${tag}>`);
        continue;
      }
      if (!ALLOWED_TAGS.has(tag)) {
        recordRemoval(counts, `<${tag}>`);
        continue;
      }

      if (tag === "style") {
        const rawCss = child.childNodes
          .map((n) =>
            n.nodeName === "#text"
              ? (n as DefaultTreeAdapterTypes.TextNode).value
              : "",
          )
          .join("");
        const safeCss = sanitizeCssText(rawCss, counts);
        collectedCss.push(safeCss);
        child.attrs = [];
        child.childNodes = [
          {
            nodeName: "#text",
            value: safeCss,
            parentNode: child,
          } as DefaultTreeAdapterTypes.TextNode,
        ];
        nextChildren.push(child);
        continue;
      }

      const allowedForTag = ALLOWED_TAG_ATTRS[tag];
      const cleanedAttrs: Array<{ name: string; value: string }> = [];
      let preservedTarget: string | null = null;
      let hasValidSvgUseHref = false;
      let hasRoleButton = false;

      for (const attr of child.attrs) {
        const attrName = attr.name.toLowerCase();
        if (attrName.startsWith("on")) {
          recordRemoval(counts, attrName);
          continue;
        }
        if (attrName === "role" && attr.value.trim().toLowerCase() === "button") {
          hasRoleButton = true;
        }
        if (attrName === "action" || attrName === "formaction") {
          preservedTarget ??= extractSafeDesignTarget(attr.value);
          recordRemoval(counts, attrName);
          continue;
        }
        if (attrName === "data-vk-target") {
          const safeTarget = extractSafeDesignTarget(attr.value);
          if (safeTarget) {
            preservedTarget ??= safeTarget;
          } else {
            recordRemoval(counts, attrName);
          }
          continue;
        }
        if (
          attrName === "data-link" ||
          attrName === "data-target" ||
          attrName === "data-href" ||
          attrName === "data-page" ||
          attrName === "data-vk-modal"
        ) {
          const trimmedAttr = attr.value.trim();
          const candidateVal =
            attrName === "data-vk-modal" &&
            trimmedAttr &&
            !trimmedAttr.startsWith("#") &&
            !trimmedAttr.startsWith("/")
              ? (/^[A-Za-z_][A-Za-z0-9_.:-]*$/.test(trimmedAttr)
                  ? `#${trimmedAttr}`
                  : "")
              : trimmedAttr;
          const safeLinkTarget = extractSafeDesignTarget(candidateVal);
          if (safeLinkTarget) {
            preservedTarget ??= safeLinkTarget;
          } else {
            recordRemoval(counts, attrName);
            continue;
          }
        }

        const isAriaOrData =
          attrName.startsWith("aria-") ||
          (attrName.startsWith("data-") &&
            attrName !== "data-vk-id" &&
            attrName !== "data-vk-target");
        const isPermitted =
          ALLOWED_GLOBAL_ATTRS.has(attrName) ||
          isAriaOrData ||
          Boolean(allowedForTag?.has(attrName));

        if (!isPermitted) {
          recordRemoval(counts, attrName);
          continue;
        }

        if (attrName === "href") {
          const val = attr.value.trim();
          if (tag === "use") {
            if (!SAFE_LOCAL_SVG_USE_HREF_RE.test(val)) {
              if (/^(?:https?:|\/\/|(?:javascript|data|vbscript):)/i.test(val)) {
                recordRemoval(counts, "external-url");
              }
              continue;
            }
            hasValidSvgUseHref = true;
            cleanedAttrs.push({ name: "href", value: val });
            continue;
          }
          preservedTarget ??= extractSafeDesignTarget(val);
          if (val !== "#" && !val.startsWith("#")) {
            recordRemoval(counts, "href");
            cleanedAttrs.push({ name: "href", value: "#" });
            continue;
          }
          cleanedAttrs.push({ name: "href", value: val });
          continue;
        }

        if (attrName === "src") {
          if (!isSafeAssetOrDataUri(attr.value)) {
            recordRemoval(counts, "external-src");
            continue;
          }
          cleanedAttrs.push({ name: "src", value: attr.value.trim() });
          continue;
        }

        if (attrName === "style") {
          const safeStyle = sanitizeInlineStyle(attr.value, counts);
          if (safeStyle) {
            cleanedAttrs.push({ name: "style", value: safeStyle });
          }
          continue;
        }

        if (attrName === "fill-opacity" || attrName === "stroke-opacity") {
          const opVal = attr.value.trim();
          const numOk =
            /^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/.test(opVal) ||
            (/^(?:\d+(?:\.\d+)?|\.\d+)%$/.test(opVal) &&
              Number.parseFloat(opVal) >= 0 &&
              Number.parseFloat(opVal) <= 100);
          if (!numOk) {
            recordRemoval(counts, attrName);
            continue;
          }
          cleanedAttrs.push({ name: attrName, value: opVal });
          continue;
        }

        if (attrName === "fill-rule" || attrName === "clip-rule") {
          const ruleVal = attr.value.trim().toLowerCase();
          if (ruleVal !== "nonzero" && ruleVal !== "evenodd") {
            recordRemoval(counts, attrName);
            continue;
          }
          cleanedAttrs.push({ name: attrName, value: ruleVal });
          continue;
        }

        if (attrName === "stroke-dasharray") {
          const dashVal = attr.value.trim();
          if (!/^(none|[0-9]+(?:\.[0-9]+)?%?(?:[\s,]+[0-9]+(?:\.[0-9]+)?%?)*)$/i.test(dashVal)) {
            recordRemoval(counts, "stroke-dasharray");
            continue;
          }
          cleanedAttrs.push({ name: attrName, value: dashVal });
          continue;
        }

        if (attrName === "fill" || attrName === "stroke") {
          const checked = isSafeSvgPaintValue(attr.value);
          if (!checked.ok) {
            recordRemoval(
              counts,
              checked.isExternalUrl ? "external-url" : attrName,
            );
            continue;
          }
          cleanedAttrs.push({ name: attrName, value: attr.value.trim() });
          continue;
        }

        if (attrName === "clip-path" || attrName === "mask") {
          const val = attr.value.trim();
          const isSafeRef =
            val.toLowerCase() === "none" ||
            /^url\(\s*['"]?#[A-Za-z_][A-Za-z0-9_.:-]*['"]?\s*\)$/i.test(val);
          if (!isSafeRef) {
            const checked = isSafeSvgPaintValue(val);
            recordRemoval(
              counts,
              checked.isExternalUrl ? "external-url" : attrName,
            );
            continue;
          }
          cleanedAttrs.push({ name: attrName, value: val });
          continue;
        }

        cleanedAttrs.push({ name: attrName, value: attr.value });
      }

      if (tag === "use" && !hasValidSvgUseHref) {
        recordRemoval(counts, "<use>");
        continue;
      }

      if (
        preservedTarget &&
        (tag === "a" ||
          tag === "form" ||
          tag === "button" ||
          tag === "input" ||
          hasRoleButton)
      ) {
        cleanedAttrs.push({ name: "data-vk-target", value: preservedTarget });
      }

      vkCounter += 1;
      cleanedAttrs.push({ name: "data-vk-id", value: `v${vkCounter}` });
      child.attrs = cleanedAttrs;

      cleanChildren(child);
      nextChildren.push(child);
    }
    parent.childNodes = nextChildren;
  }

  cleanChildren(fragment);

  return {
    html: serialize(fragment),
    cssText: collectedCss.join("\n"),
    visibleText: textParts.join(" "),
    sanitized: [...counts.entries()].map(([removed, count]) => ({
      removed,
      count,
    })),
  };
}

/**
 * Sanitizes standalone project-level stylesheet CSS (`shared_css`) using the same
 * strict `css-tree` AST allowlist used for `<style>` blocks inside pages.
 */
export function sanitizeDesignCss(rawCss: string): {
  css: string;
  sanitized: SanitizedItemReport[];
} {
  const counts = new Map<string, number>();
  const trimmed = rawCss.trim();
  if (!trimmed) {
    return { css: "", sanitized: [] };
  }
  const css = sanitizeCssText(trimmed, counts).trim();
  return {
    css,
    sanitized: [...counts.entries()].map(([removed, count]) => ({
      removed,
      count,
    })),
  };
}

/**
 * Extracts unique CSS class names declared in a stylesheet (e.g. `shared_css`),
 * preserving first-seen declaration order.
 */
export function extractCssClassNames(cssText: string): string[] {
  const trimmed = cssText.trim();
  if (!trimmed) return [];
  const names = new Set<string>();
  try {
    const ast = csstree.parse(trimmed, { parseAtrulePrelude: true });
    csstree.walk(ast, {
      enter(node: csstree.CssNode) {
        if (node.type === "ClassSelector" && node.name) {
          names.add(node.name);
        }
      },
    });
  } catch {
    return [];
  }
  return [...names];
}


