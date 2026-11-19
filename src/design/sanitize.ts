import * as csstree from "css-tree";
import { parse, parseFragment, serialize } from "parse5";
import type { DefaultTreeAdapterTypes } from "parse5";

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
  "rect",
  "line",
  "polyline",
  "polygon",
  "g",
  "defs",
  "lineargradient",
  "stop",
  "title",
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
  a: new Set(["href", "target", "rel"]),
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
    "fill",
    "stroke",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "xmlns",
  ]),
  path: new Set(["d", "fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "opacity"]),
  circle: new Set(["cx", "cy", "r", "fill", "stroke", "stroke-width"]),
  rect: new Set(["x", "y", "width", "height", "rx", "ry", "fill", "stroke", "stroke-width"]),
  line: new Set(["x1", "y1", "x2", "y2", "stroke", "stroke-width"]),
  polyline: new Set(["points", "fill", "stroke", "stroke-width"]),
  polygon: new Set(["points", "fill", "stroke", "stroke-width"]),
  g: new Set(["fill", "stroke", "transform", "opacity"]),
  progress: new Set(["value", "max"]),
  meter: new Set(["value", "min", "max", "low", "high", "optimum"]),
};

function recordRemoval(counts: Map<string, number>, key: string) {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

function isSafeDataUri(val: string): boolean {
  const normalized = val.trim().toLowerCase();
  return (
    normalized.startsWith("data:image/png") ||
    normalized.startsWith("data:image/jpeg") ||
    normalized.startsWith("data:image/webp") ||
    normalized.startsWith("data:image/gif") ||
    normalized.startsWith("data:image/svg+xml")
  );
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

function sanitizeCssAst(
  ast: csstree.CssNode,
  counts: Map<string, number>,
  prefix: string,
): void {
  const outerWalk: csstree.WalkOptionsNoVisit = {
    enter(node, item, list) {
      if (node.type === "Atrule") {
        const name = decodeCssEscapes(node.name).toLowerCase();
        if (!ALLOWED_CSS_ATRULES.has(name)) {
          recordRemoval(counts, name === "import" ? "@import" : `@${name}`);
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

        let dropDeclaration = false;
        let dropReason = "";

        const valueWalk: csstree.WalkOptionsNoVisit = {
          enter(valNode, valItem, valList) {
            if (valNode.type === "Function") {
              const fnName = decodeCssEscapes(valNode.name).toLowerCase();
              if (fnName === "expression") {
                dropDeclaration = true;
                dropReason = `${prefix}expression()`;
                return csstree.walk.break;
              }
              if (fnName === "url" || fnName === "image-set") {
                const rawArg = csstree.generate(valNode);
                const inner = rawArg
                  .replace(/^[^(]+\(/, "")
                  .replace(/\)$/, "")
                  .replace(/^['"]|['"]$/g, "")
                  .trim();
                const decodedInner = decodeCssEscapes(inner);
                if (!isSafeDataUri(decodedInner)) {
                  recordRemoval(counts, `${prefix}external-url`);
                  if (valList && valItem) {
                    valList.replace(
                      valItem,
                      valList.createItem({
                        type: "Identifier",
                        name: "none",
                      }),
                    );
                  } else {
                    dropDeclaration = true;
                    dropReason = `${prefix}external-url`;
                  }
                  return csstree.walk.skip;
                }
              }
            }

            if (valNode.type === "Url") {
              const decodedUrl = decodeCssEscapes(valNode.value).trim();
              if (!isSafeDataUri(decodedUrl)) {
                recordRemoval(counts, `${prefix}external-url`);
                if (valList && valItem) {
                  valList.replace(
                    valItem,
                    valList.createItem({
                      type: "Identifier",
                      name: "none",
                    }),
                  );
                } else {
                  dropDeclaration = true;
                  dropReason = `${prefix}external-url`;
                }
              }
            }

            if (valNode.type === "Raw") {
              const decodedRaw = decodeCssEscapes(valNode.value);
              if (/url\s*\(|expression\s*\(|javascript\s*:/i.test(decodedRaw)) {
                dropDeclaration = true;
                dropReason = `${prefix}unsafe-raw-css`;
                return csstree.walk.break;
              }
            }
          },
        };
        csstree.walk(node.value, valueWalk);

        if (dropDeclaration) {
          recordRemoval(counts, dropReason);
          if (list && item) {
            list.remove(item);
          }
          return csstree.walk.skip;
        }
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
    const ast = csstree.parse(rawCss, { parseAtrulePrelude: true });
    sanitizeCssAst(ast, counts, "");
    return csstree.generate(ast);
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
    const ast = csstree.parse(trimmed, { context: "declarationList" });
    sanitizeCssAst(ast, counts, "style-");
    return csstree.generate(ast).trim();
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
        } else if (node.tagName === "style") {
          styles.push(node);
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
      const bodyStyleSet = new Set(bodyChildren);
      const headStyles = styles.filter((s) => !bodyStyleSet.has(s));
      fragment.childNodes = [...headStyles, ...bodyChildren];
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

      for (const attr of child.attrs) {
        const attrName = attr.name.toLowerCase();
        if (attrName.startsWith("on")) {
          recordRemoval(counts, attrName);
          continue;
        }
        if (attrName === "action" || attrName === "formaction") {
          recordRemoval(counts, attrName);
          continue;
        }

        const isAriaOrData =
          attrName.startsWith("aria-") ||
          (attrName.startsWith("data-") && attrName !== "data-vk-id");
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
          if (val !== "#" && !val.startsWith("#")) {
            recordRemoval(counts, "href");
            cleanedAttrs.push({ name: "href", value: "#" });
            continue;
          }
          cleanedAttrs.push({ name: "href", value: val });
          continue;
        }

        if (attrName === "src") {
          if (!isSafeDataUri(attr.value)) {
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

        cleanedAttrs.push({ name: attrName, value: attr.value });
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

