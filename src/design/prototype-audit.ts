import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";

type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
type TextNode = DefaultTreeAdapterTypes.TextNode;

function isElement(node: Node): node is Element {
  return "tagName" in node;
}

function getAttr(el: Element, name: string): string | null {
  const lower = name.toLowerCase();
  const found = el.attrs?.find((a) => a.name.toLowerCase() === lower);
  return found ? found.value : null;
}

function readNodeText(node: Node): string {
  if (node.nodeName === "#text") {
    return (node as TextNode).value;
  }
  if (!("childNodes" in node) || !Array.isArray(node.childNodes)) {
    return "";
  }
  return node.childNodes.map(readNodeText).join(" ");
}

function readTriggerLabel(el: Element): string {
  const aria = getAttr(el, "aria-label")?.trim();
  if (aria) return aria;
  const text = readNodeText(el).replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 60);
  return (getAttr(el, "value") ?? "").trim().slice(0, 60);
}

function normalizeRouteOrKey(raw: string): string {
  return raw
    .split(/[?#]/)[0]!
    .replace(/^\.\//, "/")
    .replace(/\/+$/, "")
    .toLowerCase() || "/";
}

export interface PrototypeCrudAuditResult {
  warnings: string[];
}

/**
 * Audits sanitized page HTML against planned project routes and modal IDs so
 * DesignKit MCP save responses immediately highlight broken prototype links or
 * missing Create/Update/Delete modal targets.
 */
export function auditPrototypeAndCrudLinks(
  sanitizedHtml: string,
  availablePages: ReadonlyArray<{ key: string; route: string }>,
): PrototypeCrudAuditResult {
  const fragment = parseFragment(sanitizedHtml);
  const elementIds = new Set<string>();

  const collectIds = (node: Node) => {
    if (isElement(node)) {
      const id = getAttr(node, "id")?.trim();
      if (id) elementIds.add(id);
    }
    if ("childNodes" in node && Array.isArray(node.childNodes)) {
      for (const child of node.childNodes) collectIds(child);
    }
  };
  collectIds(fragment);

  const pageTargets = new Set<string>();
  for (const p of availablePages) {
    pageTargets.add(normalizeRouteOrKey(p.route));
    pageTargets.add(p.key.toLowerCase());
    pageTargets.add(`/${p.key.toLowerCase()}`);
  }

  const warnings: string[] = [];
  const seenWarnings = new Set<string>();
  const pushWarning = (msg: string) => {
    if (warnings.length >= 8 || seenWarnings.has(msg)) return;
    seenWarnings.add(msg);
    warnings.push(msg);
  };

  const walk = (node: Node, formTarget: string | null, insideModal: boolean) => {
    if (!isElement(node)) {
      if ("childNodes" in node && Array.isArray(node.childNodes)) {
        for (const child of node.childNodes) walk(child, formTarget, insideModal);
      }
      return;
    }

    const tag = node.tagName.toLowerCase();
    const cls = getAttr(node, "class") ?? "";
    const clsTokens = cls.split(/\s+/).filter(Boolean);
    const nextInsideModal =
      insideModal ||
      clsTokens.includes("vk-modal") ||
      clsTokens.includes("vk-confirm") ||
      (getAttr(node, "role") ?? "").toLowerCase() === "dialog";

    const ownTarget =
      getAttr(node, "data-vk-target")?.trim() ||
      getAttr(node, "data-link")?.trim() ||
      null;
    const nextFormTarget = tag === "form" ? ownTarget : formTarget;

    const btnType = (getAttr(node, "type") ?? "").toLowerCase();
    const isSubmitControl =
      (tag === "button" && (btnType === "" || btnType === "submit")) ||
      (tag === "input" && btnType === "submit");
    const isInteractive =
      tag === "a" ||
      tag === "button" ||
      isSubmitControl ||
      (getAttr(node, "role") ?? "").toLowerCase() === "button";

    if (isInteractive && !insideModal) {
      const hrefAttr = tag === "a" ? getAttr(node, "href")?.trim() ?? "" : "";
      const hashTarget =
        hrefAttr.startsWith("#") && hrefAttr.length > 1 ? hrefAttr : null;
      const effectiveTarget =
        ownTarget ?? hashTarget ?? (isSubmitControl ? formTarget : null);
      const label = readTriggerLabel(node) || (tag === "a" ? "Tautan" : "Tombol");

      if (effectiveTarget?.startsWith("#")) {
        const modalId = effectiveTarget.slice(1);
        if (modalId && modalId !== "vk-close" && !elementIds.has(modalId)) {
          pushWarning(
            `Pemicu "${label}" mengarah ke ${effectiveTarget}, namun elemen id="${modalId}" (.vk-modal/.vk-confirm) belum tersedia pada halaman ini.`,
          );
        }
      } else if (!effectiveTarget) {
        if (/\b(tambah|buat|ubah|sunting|edit|hapus|nonaktif|arsip)\b/i.test(label)) {
          pushWarning(
            `Aksi CRUD "${label}" belum memiliki target modal (#modal-tambah-... / #modal-ubah-... / #modal-hapus-...) atau halaman tujuan.`,
          );
        } else if (
          tag === "a" ||
          (isSubmitControl && /\b(masuk|login|daftar|register|lanjut)\b/i.test(label))
        ) {
          pushWarning(
            `Kontrol navigasi "${label}" belum memiliki data-link / target halaman tujuan.`,
          );
        }
      } else if (pageTargets.size > 0) {
        const norm = normalizeRouteOrKey(effectiveTarget);
        const slug = norm.replace(/^\/+/, "");
        if (!pageTargets.has(norm) && !pageTargets.has(slug)) {
          pushWarning(
            `Target "${effectiveTarget}" pada "${label}" tidak ditemukan di available_pages proyek.`,
          );
        }
      }
    }

    if (Array.isArray(node.childNodes)) {
      for (const child of node.childNodes) {
        walk(child, nextFormTarget, nextInsideModal);
      }
    }
  };

  walk(fragment, null, false);
  return { warnings };
}
