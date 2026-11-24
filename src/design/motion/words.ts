export function splitElementIntoWords(
  el: HTMLElement,
  doc: Document = document,
): HTMLElement[] {
  if (el.dataset.vkWordsSplit === "true") {
    return Array.from(el.querySelectorAll<HTMLElement>(".vk-word"));
  }
  const originalText = (el.textContent ?? "").trim();
  if (!originalText) return [];
  if (!el.getAttribute("aria-label")) {
    el.setAttribute("aria-label", originalText);
  }

  const textNodes: Text[] = [];
  const collectTextNodes = (node: Node) => {
    if (node.nodeType === 3) {
      textNodes.push(node as Text);
      return;
    }
    const children = node.childNodes;
    if (!children) return;
    for (let i = 0; i < children.length; i += 1) {
      collectTextNodes(children[i]!);
    }
  };
  collectTextNodes(el);

  const wordNodes: HTMLElement[] = [];
  for (const textNode of textNodes) {
    const raw = textNode.textContent ?? "";
    if (!raw.trim()) continue;
    const parent = textNode.parentNode ?? el;
    const tokens = raw.split(/(\s+)/);
    const frag = doc.createDocumentFragment();

    for (const token of tokens) {
      if (!token) continue;
      if (/^\s+$/.test(token)) {
        frag.appendChild(doc.createTextNode(token));
        continue;
      }
      const span = doc.createElement("span");
      span.className = "vk-word";
      span.setAttribute("aria-hidden", "true");
      span.style.display = "inline-block";
      span.style.willChange = "transform, opacity";
      span.textContent = token;
      frag.appendChild(span);
      wordNodes.push(span);
    }

    if (typeof parent.replaceChild === "function") {
      parent.replaceChild(frag, textNode);
    }
  }

  el.dataset.vkWordsSplit = "true";
  return wordNodes;
}

