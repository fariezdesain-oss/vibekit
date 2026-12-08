import { escapeInlineScriptCode } from "@/design/render";

/**
 * Safely injects the locally bundled motion runtime source into a rendered
 * frame `srcDoc` HTML string using the frame's CSP script nonce.
 *
 * Uses a replacer function so literal `$&` / `$1` sequences inside minified
 * GSAP/Motion/Lenis bundles are never interpreted by `String.prototype.replace`.
 */
export function injectMotionRuntimeIntoSrcDoc(
  renderedSrcDoc: string,
  motionRuntimeCode: string | null | undefined,
): string {
  if (!renderedSrcDoc || !motionRuntimeCode) return renderedSrcDoc;
  if (renderedSrcDoc.includes('id="vk-motion-runtime"')) return renderedSrcDoc;
  const nonceMatch = /script-src\s+'nonce-([^']+)'/.exec(renderedSrcDoc);
  if (!nonceMatch) return renderedSrcDoc;
  const nonce = nonceMatch[1]!;
  const safeCode = escapeInlineScriptCode(motionRuntimeCode);
  const closeIdx = renderedSrcDoc.lastIndexOf("</body>");
  if (closeIdx === -1) return renderedSrcDoc;
  return `${renderedSrcDoc.slice(0, closeIdx)}<script nonce="${nonce}" id="vk-motion-runtime">${safeCode}</script>\n${renderedSrcDoc.slice(closeIdx)}`;
}

