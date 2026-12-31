import { generateFrameNonce } from "@/design/render";
import type { DesignPagePlatform, DesignPlatform } from "@/lib/schemas/design";

export interface PrototypeViewerPageEntry {
  key: string;
  title: string;
  route: string;
  platform: DesignPagePlatform;
  file: string;
  standaloneHtml: string;
}

function escapeHtmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeJsonForHtmlScript(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

const SHARED_MOTION_PLACEHOLDER = "/*VK_SHARED_MOTION_RUNTIME*/";
const SHARED_PLUGINS_PLACEHOLDER = "/*VK_SHARED_PLUGIN_RUNTIMES*/";
const SHARED_KIT_CSS_PLACEHOLDER = "/*VK_SHARED_KIT_CSS*/";
const SHARED_KIT_BRIDGE_CSS_PLACEHOLDER = "/*VK_SHARED_KIT_BRIDGE_CSS*/";
const SHARED_CUSTOM_CSS_PLACEHOLDER = "/*VK_SHARED_CUSTOM_CSS*/";

function extractIdenticalStyleBlock(
  pagesHtml: readonly string[],
  styleId: string,
): string | null {
  const re = new RegExp(`<style id="${styleId}">([\\s\\S]*?)<\\/style>`);
  let matchedCss: string | null = null;
  for (const html of pagesHtml) {
    const match = re.exec(html);
    if (!match) continue;
    const css = match[1] ?? "";
    if (!css.trim()) continue;
    if (matchedCss === null) {
      matchedCss = css;
    } else if (matchedCss !== css) {
      return null;
    }
  }
  return matchedCss;
}

const FRAME_INTERACTION_BRIDGE_JS = `(function(){
  if (window.__vkProtoBridge === true) return;
  window.__vkProtoBridge = true;
  function showModal(el) {
    if (!el) return;
    document.querySelectorAll('.vk-modal.vk-open, .vk-modal[data-open="true"], .vk-confirm[data-open="true"], [role="dialog"][data-open="true"]').forEach(function(m) {
      if (m !== el) {
        m.classList.remove('vk-open');
        m.removeAttribute('data-open');
        m.setAttribute('aria-hidden', 'true');
      }
    });
    el.classList.add('vk-open');
    el.setAttribute('data-open', 'true');
    el.setAttribute('aria-hidden', 'false');
  }
  function openModalByHash(hash) {
    if (!hash || hash.charAt(0) !== '#') return false;
    var target = document.getElementById(hash.slice(1));
    if (!target) return false;
    var isDialogTarget =
      (target.classList &&
        (target.classList.contains('vk-modal') || target.classList.contains('vk-confirm'))) ||
      (target.getAttribute && target.getAttribute('role') === 'dialog');
    if (!isDialogTarget) return false;
    showModal(target);
    return true;
  }
  function closeAllModals() {
    document.querySelectorAll('.vk-modal.vk-open, .vk-modal[data-open="true"], .vk-confirm[data-open="true"], [role="dialog"][data-open="true"]').forEach(function(m) {
      m.classList.remove('vk-open');
      m.removeAttribute('data-open');
      m.setAttribute('aria-hidden', 'true');
    });
  }
  var styleEl = document.createElement('style');
  styleEl.textContent = '.vk-modal.vk-open, .vk-modal[data-open="true"], .vk-confirm[data-open="true"], [role="dialog"][data-open="true"] { display: flex !important; position: fixed !important; inset: 0 !important; z-index: 9999 !important; align-items: center; justify-content: center; background: rgba(15,23,42,0.64); padding: 16px; }';
  document.head.appendChild(styleEl);
  document.addEventListener('click', function(ev) {
    var raw = ev.target;
    var ddOpt = raw && raw.closest ? raw.closest('.vk-dropdown-option') : null;
    if (ddOpt) {
      var dd = ddOpt.closest('.vk-dropdown');
      if (dd) {
        var valEl = dd.querySelector('.vk-dropdown-value');
        if (valEl) valEl.textContent = (ddOpt.textContent || '').trim();
        dd.querySelectorAll('.vk-dropdown-option').forEach(function(opt) {
          opt.setAttribute('aria-selected', opt === ddOpt ? 'true' : 'false');
        });
        dd.removeAttribute('open');
      }
    }
    var el = raw && raw.closest ? raw.closest('[data-link],[data-vk-target],[data-vk-modal],a[href],button,[data-vk-close]') : null;
    if (!el) return;
    var modalAttr = el.getAttribute('data-vk-modal');
    if (modalAttr) {
      ev.preventDefault();
      openModalByHash(modalAttr.charAt(0) === '#' ? modalAttr : '#' + modalAttr);
      return;
    }
    var target = el.getAttribute('data-link') || el.getAttribute('data-vk-target') || el.getAttribute('href') || '';
    if (el.hasAttribute('data-vk-close') || target === '#vk-close' || (el.classList && (el.classList.contains('vk-modal-close') || el.classList.contains('vk-close')))) {
      ev.preventDefault();
      closeAllModals();
      return;
    }
    if (!target || target === '#') {
      if (el.closest && el.closest('.vk-modal, .vk-confirm, [role="dialog"]') && (el.textContent || '').trim().toLowerCase() === 'batal') {
        ev.preventDefault();
        closeAllModals();
      }
      return;
    }
    if (target.charAt(0) === '#') {
      if (openModalByHash(target)) {
        ev.preventDefault();
      }
      return;
    }
    ev.preventDefault();
    try {
      window.parent.postMessage({ type: 'vk-proto-navigate', target: target }, '*');
    } catch (_) {}
  });
  document.addEventListener('submit', function(ev) {
    ev.preventDefault();
    var form = ev.target;
    if (!form || !form.getAttribute) return;
    var target = form.getAttribute('data-link') || form.getAttribute('data-vk-target');
    if (!target) return;
    try {
      window.parent.postMessage({ type: 'vk-proto-navigate', target: target }, '*');
    } catch (_) {}
  });
  document.addEventListener('keydown', function(ev) {
    if (ev.key === 'Escape') closeAllModals();
  });
})();`;

function enhanceStandaloneHtmlForPrototypeViewer(
  standaloneHtml: string,
  hasSharedMotionRuntime: boolean,
  hasSharedPluginRuntimes: boolean,
  sharedStylePlaceholders: {
    kitCss: string | null;
    bridgeCss: string | null;
    sharedCss: string | null;
    kitPh: string;
    bridgePh: string;
    customPh: string;
    motionPh: string;
    pluginsPh: string;
  },
): string {
  const nonce = generateFrameNonce();

  let html = standaloneHtml.replace(
    "script-src 'none'",
    `script-src 'nonce-${nonce}'`,
  );
  if (sharedStylePlaceholders.kitCss) {
    html = html.replace(
      `<style id="vk-kit">${sharedStylePlaceholders.kitCss}</style>`,
      `<style id="vk-kit">${sharedStylePlaceholders.kitPh}</style>`,
    );
  }
  if (sharedStylePlaceholders.bridgeCss) {
    html = html.replace(
      `<style id="vk-kit-bridge">${sharedStylePlaceholders.bridgeCss}</style>`,
      `<style id="vk-kit-bridge">${sharedStylePlaceholders.bridgePh}</style>`,
    );
  }
  if (sharedStylePlaceholders.sharedCss) {
    html = html.replace(
      `<style id="vk-shared">${sharedStylePlaceholders.sharedCss}</style>`,
      `<style id="vk-shared">${sharedStylePlaceholders.customPh}</style>`,
    );
  }
  const injectedTags = [
    `<script nonce="${nonce}" id="vk-proto-bridge">${FRAME_INTERACTION_BRIDGE_JS}</script>`,
    hasSharedMotionRuntime
      ? `<script nonce="${nonce}" id="vk-motion-runtime">${sharedStylePlaceholders.motionPh}</script>`
      : "",
    hasSharedPluginRuntimes
      ? `<script nonce="${nonce}" id="vk-plugin-runtimes">${sharedStylePlaceholders.pluginsPh}</script>`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const bodyCloseIdx = html.lastIndexOf("</body>");
  if (bodyCloseIdx !== -1) {
    html = `${html.slice(0, bodyCloseIdx)}${injectedTags}\n${html.slice(bodyCloseIdx)}`;
  }
  return html;
}

/**
 * Builds a single offline-ready interactive `index.html` client presentation viewer
 * for exported DesignKit ZIP bundles. Supports live `[data-link]` navigation between
 * exported pages, Responsive Desktop/Tablet/Mobile viewports, and keyboard shortcuts.
 */
export function buildClientPrototypeViewerHtml(params: {
  projectTitle: string;
  platform: DesignPlatform;
  uiStyleName: string;
  pages: readonly PrototypeViewerPageEntry[];
  mediaAssetMap?: Readonly<Record<string, string>> | null;
  motionRuntimeCode?: string | null;
  pluginRuntimeCode?: string | null;
  language?: string;
}): string {
  const isEn = params.language === "en";
  const safeMotion =
    typeof params.motionRuntimeCode === "string" &&
    params.motionRuntimeCode.trim().length > 0
      ? params.motionRuntimeCode
          .replace(/<\/script/gi, "<\\/script")
          .replace(/<!--/g, "<\\!--")
      : "";
  const hasSharedMotionRuntime = safeMotion.length > 0;
  const safePlugins =
    typeof params.pluginRuntimeCode === "string" &&
    params.pluginRuntimeCode.trim().length > 0
      ? params.pluginRuntimeCode
          .replace(/<\/script/gi, "<\\/script")
          .replace(/<!--/g, "<\\!--")
      : "";
  const hasSharedPluginRuntimes = safePlugins.length > 0;
  const rawHtmls = params.pages.map((p) => p.standaloneHtml);
  const sharedKitCss = extractIdenticalStyleBlock(rawHtmls, "vk-kit");
  const sharedBridgeCss = extractIdenticalStyleBlock(rawHtmls, "vk-kit-bridge");
  const sharedCustomCss = extractIdenticalStyleBlock(rawHtmls, "vk-shared");
  const placeholderNonce = generateFrameNonce().replace(/[^a-zA-Z0-9]/g, "");
  const kitPh = `${SHARED_KIT_CSS_PLACEHOLDER}:${placeholderNonce}`;
  const bridgePh = `${SHARED_KIT_BRIDGE_CSS_PLACEHOLDER}:${placeholderNonce}`;
  const customPh = `${SHARED_CUSTOM_CSS_PLACEHOLDER}:${placeholderNonce}`;
  const motionPh = `${SHARED_MOTION_PLACEHOLDER}:${placeholderNonce}`;
  const pluginsPh = `${SHARED_PLUGINS_PLACEHOLDER}:${placeholderNonce}`;
  const serializedPages = params.pages.map((p) => ({
    key: p.key,
    title: p.title,
    route: p.route,
    platform: p.platform,
    file: p.file,
    html: enhanceStandaloneHtmlForPrototypeViewer(
      p.standaloneHtml,
      hasSharedMotionRuntime,
      hasSharedPluginRuntimes,
      {
        kitCss: sharedKitCss,
        bridgeCss: sharedBridgeCss,
        sharedCss: sharedCustomCss,
        kitPh,
        bridgePh,
        customPh,
        motionPh,
        pluginsPh,
      },
    ),
  }));

  const titleText = escapeHtmlText(params.projectTitle);
  const styleText = escapeHtmlText(params.uiStyleName);
  const lang = isEn ? "en" : "id";

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${titleText} - Interactive Prototype</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      background: #0F172A;
      color: #F8FAFC;
      font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    .vk-proto-shell {
      display: flex;
      flex-direction: column;
      height: 100vh;
    }
    .vk-proto-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 16px;
      background: #1E293B;
      border-bottom: 1px solid #334155;
    }
    .vk-proto-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .vk-proto-title {
      font-size: 14px;
      font-weight: 700;
      color: #F8FAFC;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 260px;
    }
    .vk-proto-badge {
      font-size: 11px;
      font-weight: 600;
      padding: 3px 8px;
      border-radius: 6px;
      background: #0F172A;
      border: 1px solid #334155;
      color: #CBD5E1;
    }
    .vk-proto-controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .vk-proto-btn, .vk-proto-select, .vk-proto-link {
      font-size: 12px;
      font-weight: 600;
      min-height: 36px;
      padding: 0 10px;
      border-radius: 8px;
      border: 1px solid #334155;
      background: #0F172A;
      color: #F8FAFC;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
    }
    .vk-proto-btn:hover, .vk-proto-link:hover {
      border-color: #22D3A6;
    }
    .vk-proto-btn[aria-pressed="true"] {
      background: #22D3A6;
      color: #06211A;
      border-color: #22D3A6;
    }
    .vk-proto-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .vk-proto-btn:focus-visible, .vk-proto-select:focus-visible, .vk-proto-link:focus-visible {
      outline: 2px solid #22D3A6;
      outline-offset: 2px;
    }
    .vk-proto-canvas {
      flex: 1;
      min-height: 0;
      overflow: auto;
      padding: 20px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      background: radial-gradient(circle at top, #1E293B 0%, #0F172A 65%);
    }
    .vk-proto-frame-wrap {
      width: 100%;
      height: calc(100vh - 102px);
      min-height: 520px;
      border-radius: 12px;
      border: 1px solid #334155;
      background: #FFFFFF;
      overflow: hidden;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
      transition: width 160ms ease;
    }
    .vk-proto-frame {
      width: 100%;
      height: 100%;
      border: 0;
      display: block;
      background: #FFFFFF;
    }
    .vk-proto-meta {
      font-size: 12px;
      color: #CBD5E1;
      font-family: ui-monospace, monospace;
    }
    @media (prefers-reduced-motion: reduce) {
      .vk-proto-frame-wrap { transition: none; }
    }
  </style>
</head>
<body>
  <div class="vk-proto-shell">
    <header class="vk-proto-bar">
      <div class="vk-proto-brand">
        <span class="vk-proto-title">${titleText}</span>
        <span class="vk-proto-badge">${styleText}</span>
        <span id="vk-route-label" class="vk-proto-meta">/</span>
      </div>
      <div class="vk-proto-controls">
        <button type="button" id="vk-prev" class="vk-proto-btn" aria-label="${isEn ? "Previous page" : "Halaman sebelumnya"}">&larr;</button>
        <label for="vk-page-select" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);">${isEn ? "Select page" : "Pilih halaman"}</label>
        <select id="vk-page-select" class="vk-proto-select"></select>
        <button type="button" id="vk-next" class="vk-proto-btn" aria-label="${isEn ? "Next page" : "Halaman berikutnya"}">&rarr;</button>
        <button type="button" class="vk-proto-btn" data-vp="1440px" aria-pressed="false">Desktop</button>
        <button type="button" class="vk-proto-btn" data-vp="768px" aria-pressed="false">Tablet</button>
        <button type="button" class="vk-proto-btn" data-vp="390px" aria-pressed="false">Mobile</button>
        <button type="button" class="vk-proto-btn" data-vp="100%" aria-pressed="true">Fit</button>
        <a href="style-reference.html" target="_blank" rel="noopener noreferrer" class="vk-proto-link">${isEn ? "Style Guide" : "Acuan Gaya"}</a>
      </div>
    </header>
    <main class="vk-proto-canvas">
      <div id="vk-frame-wrap" class="vk-proto-frame-wrap">
        <iframe id="vk-stage" class="vk-proto-frame" title="${titleText}" sandbox="allow-scripts allow-forms"></iframe>
      </div>
    </main>
  </div>
  <script type="application/json" id="vk-prototype-pages">${safeJsonForHtmlScript(serializedPages)}</script>
  <script type="application/json" id="vk-shared-motion-runtime">${safeJsonForHtmlScript(safeMotion)}</script>
  <script type="application/json" id="vk-shared-plugin-runtimes">${safeJsonForHtmlScript(safePlugins)}</script>
  <script type="application/json" id="vk-shared-assets">${safeJsonForHtmlScript(params.mediaAssetMap ?? {})}</script>
  <script type="application/json" id="vk-shared-styles">${safeJsonForHtmlScript({
    kitCss: sharedKitCss ?? "",
    bridgeCss: sharedBridgeCss ?? "",
    sharedCss: sharedCustomCss ?? "",
    kitPh,
    bridgePh,
    customPh,
    motionPh,
    pluginsPh,
  })}</script>
  <script>
    (function () {
      var pagesEl = document.getElementById("vk-prototype-pages");
      var motionEl = document.getElementById("vk-shared-motion-runtime");
      var pluginsEl = document.getElementById("vk-shared-plugin-runtimes");
      var assetsEl = document.getElementById("vk-shared-assets");
      var stylesEl = document.getElementById("vk-shared-styles");
      var pages = JSON.parse(pagesEl ? pagesEl.textContent || "[]" : "[]");
      var sharedMotion = JSON.parse(motionEl ? motionEl.textContent || '""' : '""');
      var sharedPlugins = JSON.parse(pluginsEl ? pluginsEl.textContent || '""' : '""');
      var sharedAssets = JSON.parse(assetsEl ? assetsEl.textContent || "{}" : "{}");
      var sharedStyles = JSON.parse(stylesEl ? stylesEl.textContent || "{}" : "{}");
      var selectEl = document.getElementById("vk-page-select");
      var stageEl = document.getElementById("vk-stage");
      var wrapEl = document.getElementById("vk-frame-wrap");
      var routeEl = document.getElementById("vk-route-label");
      var prevBtn = document.getElementById("vk-prev");
      var nextBtn = document.getElementById("vk-next");
      var vpBtns = Array.prototype.slice.call(document.querySelectorAll("[data-vp]"));
      var currentIdx = 0;

      pages.forEach(function (p, idx) {
        var opt = document.createElement("option");
        opt.value = String(idx);
        opt.textContent = (idx + 1) + ". " + p.title + " (" + p.platform.toUpperCase() + ")";
        selectEl.appendChild(opt);
      });

      function applyViewportWidth(width) {
        wrapEl.style.width = width;
        vpBtns.forEach(function (btn) {
          btn.setAttribute("aria-pressed", btn.getAttribute("data-vp") === width ? "true" : "false");
        });
      }

      function renderPage(idx) {
        if (!pages.length) return;
        currentIdx = Math.max(0, Math.min(idx, pages.length - 1));
        var active = pages[currentIdx];
        selectEl.value = String(currentIdx);
        routeEl.textContent = active.route + " (" + active.key + ")";
        var htmlDoc = active.html;
        if (sharedStyles.kitCss && sharedStyles.kitPh) {
          htmlDoc = htmlDoc.replace("<style id=\"vk-kit\">" + sharedStyles.kitPh + "</style>", function () {
            return "<style id=\"vk-kit\">" + sharedStyles.kitCss + "</style>";
          });
        }
        if (sharedStyles.bridgeCss && sharedStyles.bridgePh) {
          htmlDoc = htmlDoc.replace("<style id=\"vk-kit-bridge\">" + sharedStyles.bridgePh + "</style>", function () {
            return "<style id=\"vk-kit-bridge\">" + sharedStyles.bridgeCss + "</style>";
          });
        }
        if (sharedStyles.sharedCss && sharedStyles.customPh) {
          htmlDoc = htmlDoc.replace("<style id=\"vk-shared\">" + sharedStyles.customPh + "</style>", function () {
            return "<style id=\"vk-shared\">" + sharedStyles.sharedCss + "</style>";
          });
        }
        if (sharedMotion && sharedStyles.motionPh) {
          htmlDoc = htmlDoc.replace(">" + sharedStyles.motionPh + "</script>", function () {
            return ">" + sharedMotion + "</script>";
          });
        }
        if (sharedPlugins && sharedStyles.pluginsPh) {
          htmlDoc = htmlDoc.replace(">" + sharedStyles.pluginsPh + "</script>", function () {
            return ">" + sharedPlugins + "</script>";
          });
        }
        if (sharedAssets && typeof sharedAssets === "object") {
          htmlDoc = htmlDoc.replace(/vk-asset:\/\/([a-z0-9]+(?:-[a-z0-9]+)*)(?:\.(?:glb|png|jpe?g|webp))?/gi, function (matched, slug) {
            var key = String(slug || "").toLowerCase();
            return Object.prototype.hasOwnProperty.call(sharedAssets, key)
              ? sharedAssets[key]
              : matched;
          });
        }
        stageEl.srcdoc = htmlDoc;
        prevBtn.disabled = currentIdx === 0;
        nextBtn.disabled = currentIdx === pages.length - 1;
        if (active.platform === "mobile") {
          applyViewportWidth("390px");
        } else {
          var pressed = vpBtns.find(function (b) { return b.getAttribute("aria-pressed") === "true"; });
          if (pressed && pressed.getAttribute("data-vp") === "390px") {
            applyViewportWidth("100%");
          }
        }
      }

      selectEl.addEventListener("change", function () {
        renderPage(Number(selectEl.value) || 0);
      });
      prevBtn.addEventListener("click", function () {
        renderPage(currentIdx - 1);
      });
      nextBtn.addEventListener("click", function () {
        renderPage(currentIdx + 1);
      });
      vpBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
          applyViewportWidth(btn.getAttribute("data-vp") || "100%");
        });
      });

      function normalizeTargetPath(val) {
        return String(val || "")
          .trim()
          .split("#")[0]
          .split("?")[0]
          .replace(/^\\.\\//, "")
          .replace(/^\\/+|\\/+$/g, "")
          .replace(/\\.html$/i, "")
          .toLowerCase();
      }

      window.addEventListener("message", function (ev) {
        if (ev.source !== stageEl.contentWindow) return;
        if (!ev.data || ev.data.type !== "vk-proto-navigate") return;
        var rawTarget = String(ev.data.target || "").trim();
        if (!rawTarget) return;
        var normTarget = normalizeTargetPath(rawTarget);
        var foundIdx = pages.findIndex(function (p) {
          var normKey = String(p.key || "").trim().toLowerCase();
          var normRoute = normalizeTargetPath(p.route);
          return normKey === rawTarget.toLowerCase() ||
            normKey === normTarget ||
            normRoute === normTarget ||
            p.route === rawTarget;
        });
        if (foundIdx !== -1) renderPage(foundIdx);
      });

      renderPage(0);
    })();
  </script>
</body>
</html>`;
}
