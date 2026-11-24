import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import type { DesignPageViewItem } from "@/components/design/PlanEditor";
import type { FlowEdge } from "@/design/canvas-flow";
import { resolveDummyTargetPage } from "@/design/inspector-helpers";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
type TextNode = DefaultTreeAdapterTypes.TextNode;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | null {
  const found = el.attrs?.find((a) => a.name.toLowerCase() === name);
  return found ? found.value : null;
}

function collectNodeText(node: Node): string {
  if (node.nodeName === "#text") {
    return (node as TextNode).value;
  }
  if (!("childNodes" in node) || !Array.isArray(node.childNodes)) {
    return "";
  }
  return node.childNodes.map(collectNodeText).join(" ");
}

function extractCompactText(el: Element): string {
  const aria = getAttr(el, "aria-label");
  if (aria?.trim()) return aria.trim().slice(0, 60);
  const text = collectNodeText(el).replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 60);
  const val = getAttr(el, "value");
  return val ? val.trim().slice(0, 60) : "";
}

/**
 * Extracts navigation edges from a single page's sanitized HTML by reading
 * preserved `data-vk-target` attributes and button/link intent against project pages.
 */
export function extractFlowEdgesFromPage(
  fromPage: DesignPageViewItem,
  allPages: readonly DesignPageViewItem[],
): FlowEdge[] {
  if (!fromPage.html) return [];

  const fragment = parseFragment(fromPage.html);
  const edges: FlowEdge[] = [];
  const dedupe = new Set<string>();

  const visit = (node: Node, activeFormTarget: string | null, insideForm: boolean) => {
    if (!isElement(node)) {
      if ("childNodes" in node && Array.isArray(node.childNodes)) {
        for (const child of node.childNodes) visit(child, activeFormTarget, insideForm);
      }
      return;
    }

    const tag = node.tagName.toLowerCase();
    const ownTarget = getAttr(node, "data-vk-target") ?? getAttr(node, "data-link");
    const nextFormTarget = tag === "form" ? ownTarget : activeFormTarget;
    const nextInsideForm = insideForm || tag === "form";

    const isSubmitControl =
      (tag === "button" && (getAttr(node, "type") ?? "submit").toLowerCase() === "submit") ||
      (tag === "input" && (getAttr(node, "type") ?? "").toLowerCase() === "submit");

    const isTrigger =
      tag === "a" ||
      tag === "button" ||
      isSubmitControl ||
      (getAttr(node, "role") ?? "").toLowerCase() === "button";

    if (isTrigger) {
      const target = ownTarget ?? (isSubmitControl ? activeFormTarget : null);
      const label = extractCompactText(node) || (tag === "a" ? "Tautan" : "Tombol");
      const kind: FlowEdge["kind"] =
        tag === "a" ? "link" : isSubmitControl && insideForm ? "submit" : "button";
      const resolved = resolveDummyTargetPage(
        { target, label, kind },
        allPages,
        fromPage.key,
      );

      // Ignore internal hash anchors and prevent accidental self-loop connectors.
      const isHashOnly = Boolean(target && target.startsWith("#"));
      const toPageKey =
        resolved.targetPage && resolved.targetPage.key !== fromPage.key
          ? resolved.targetPage.key
          : null;

      if (!isHashOnly && (target || toPageKey)) {
        const sig = `${fromPage.key}->${toPageKey ?? target ?? ""}:${label.toLowerCase()}`;
        if (!dedupe.has(sig)) {
          dedupe.add(sig);
          edges.push({
            id: `${fromPage.key}-${edges.length + 1}`,
            fromPageKey: fromPage.key,
            toPageKey,
            targetRoute: target ?? resolved.targetPage?.route ?? null,
            label,
            kind,
            vkId: getAttr(node, "data-vk-id") ?? `v${edges.length + 1}`,
          });
        }
      }
    }

    if (Array.isArray(node.childNodes)) {
      for (const child of node.childNodes) {
        visit(child, nextFormTarget, nextInsideForm);
      }
    }
  };

  visit(fragment, null, false);
  return edges;
}

/**
 * Extracts all inter-screen flow edges across every page in the DesignKit workspace.
 */
export function extractFlowEdges(
  pages: readonly DesignPageViewItem[],
): FlowEdge[] {
  return pages.flatMap((page) => extractFlowEdgesFromPage(page, pages));
}
