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

const FRAME_INTERACTION_BRIDGE_JS = `(function(){
  if (window.__vkProtoBridge) return;
  window.__vkProtoBridge = true;
  function openModalByHash(hash) {
    if (!hash || hash.charAt(0) !== '#') return false;
    var target = document.getElementById(hash.slice(1));
    if (!target) return false;
    document.querySelectorAll('.vk-modal.vk-open').forEach(function(m) {
      if (m !== target) m.classList.remove('vk-open');
    });
    target.classList.add('vk-open');
    target.setAttribute('aria-hidden', 'false');
    return true;
  }
  function closeAllModals() {
    document.querySelectorAll('.vk-modal.vk-open').forEach(function(m) {
      m.classList.remove('vk-open');
      m.setAttribute('aria-hidden', 'true');
    });
  }
  var styleEl = document.createElement('style');
  styleEl.textContent = '.vk-modal.vk-open { display: flex !important; position: fixed !important; inset: 0 !important; z-index: 9999 !important; align-items: center; justify-content: center; background: rgba(15,23,42,0.64); padding: 16px; }';
  document.head.appendChild(styleEl);
  document.addEventListener('click', function(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('[data-link],[data-vk-target],a[href],button,[data-vk-close]') : null;
    if (!el) return;
    if (el.hasAttribute('data-vk-close') || (el.classList && (el.classList.contains('vk-modal-close') || el.classList.contains('vk-close')))) {
      ev.preventDefault();
      closeAllModals();
      return;
    }
    var target = el.getAttribute('data-link') || el.getAttribute('data-vk-target') || el.getAttribute('href') || '';
    if (!target || target === '#') {
      if (el.closest && el.closest('.vk-modal') && (el.textContent || '').trim().toLowerCase() === 'batal') {
        ev.preventDefault();
        closeAllModals();
      }
      return;
    }
    if (target.indexOf('#modal-') === 0) {
      ev.preventDefault();
      openModalByHash(target);
      return;
    }
    if (target.charAt(0) === '#') return;
    ev.preventDefault();
    try {
      window.parent.postMessage({ type: 'vk-proto-navigate', target: target }, '*');
    } catch (_) {}
  });
  document.addEventListener('submit', function(ev) {
    var form = ev.target;
    if (!form || !form.getAttribute) return;
    var target = form.getAttribute('data-link') || form.getAttribute('data-vk-target');
    if (!target) return;
    ev.preventDefault();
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
  motionRuntimeCode: string | null | undefined,
): string {
  const nonce = generateFrameNonce();
  const safeMotion =
    typeof motionRuntimeCode === "string" && motionRuntimeCode.trim().length > 0
      ? motionRuntimeCode.replace(/<\/script/gi, "<\\/script")
      : null;

  let html = standaloneHtml.replace(
    "script-src 'none'",
    `script-src 'nonce-${nonce}'`,
  );
  const injectedTags = [
    `<script nonce="${nonce}" id="vk-proto-bridge">${FRAME_INTERACTION_BRIDGE_JS}</script>`,
    safeMotion
      ? `<script nonce="${nonce}" id="vk-motion-runtime">${safeMotion}</script>`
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
  motionRuntimeCode?: string | null;
  language?: string;
}): string {
  const isEn = params.language === "en";
  const serializedPages = params.pages.map((p) => ({
    key: p.key,
    title: p.title,
    route: p.route,
    platform: p.platform,
    file: p.file,
    html: enhanceStandaloneHtmlForPrototypeViewer(
      p.standaloneHtml,
      params.motionRuntimeCode,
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
  <script>
    (function () {
      var pagesEl = document.getElementById("vk-prototype-pages");
      var pages = JSON.parse(pagesEl ? pagesEl.textContent || "[]" : "[]");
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
        stageEl.srcdoc = active.html;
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

      window.addEventListener("message", function (ev) {
        if (ev.source !== stageEl.contentWindow) return;
        if (!ev.data || ev.data.type !== "vk-proto-navigate") return;
        var rawTarget = String(ev.data.target || "").trim();
        if (!rawTarget) return;
        var clean = rawTarget.replace(/^\\/+/, "").replace(/\\.html$/i, "");
        var foundIdx = pages.findIndex(function (p) {
          return p.key === rawTarget || p.key === clean || p.route === rawTarget;
        });
        if (foundIdx !== -1) renderPage(foundIdx);
      });

      renderPage(0);
    })();
  </script>
</body>
</html>`;
}
