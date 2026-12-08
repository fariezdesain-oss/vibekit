import type { DesignPluginId } from "@/design/plugins/registry";
import { escapeInlineScriptCode } from "@/design/render";

/**
 * Safely injects enabled local DesignKit plugin runtimes into a rendered
 * frame `srcDoc` HTML string using the frame's CSP script nonce.
 */
export function injectPluginRuntimesIntoSrcDoc(
  renderedSrcDoc: string,
  pluginCodeMap: Readonly<Partial<Record<DesignPluginId, string>>> | null | undefined,
): string {
  if (!renderedSrcDoc || !pluginCodeMap) return renderedSrcDoc;
  const entries = Object.entries(pluginCodeMap).filter(
    (entry): entry is [DesignPluginId, string] =>
      typeof entry[1] === "string" && entry[1].trim().length > 0,
  );
  if (entries.length === 0) return renderedSrcDoc;

  const nonceMatch = /script-src\s+'nonce-([^']+)'/.exec(renderedSrcDoc);
  if (!nonceMatch) return renderedSrcDoc;
  const nonce = nonceMatch[1]!;

  const tags: string[] = [];
  for (const [pluginId, rawCode] of entries) {
    if (renderedSrcDoc.includes(`data-vk-plugin="${pluginId}"`)) continue;
    const safeCode = escapeInlineScriptCode(rawCode);
    tags.push(
      `<script nonce="${nonce}" data-vk-plugin="${pluginId}">${safeCode}</script>`,
    );
  }
  if (tags.length === 0) return renderedSrcDoc;

  const closeIdx = renderedSrcDoc.lastIndexOf("</body>");
  if (closeIdx === -1) return renderedSrcDoc;
  return `${renderedSrcDoc.slice(0, closeIdx)}${tags.join("\n")}\n${renderedSrcDoc.slice(closeIdx)}`;
}
