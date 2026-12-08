import type { DesignTokens } from "@/design/foundations/catalog";
import {
  renderBackgroundPatternCss,
  renderKitPaletteBridgeCss,
  renderKitRadiusBridgeCss,
  resolveSafeFrameNonce,
} from "@/design/render";
import {
  resolveDesignUiStyleBySlug,
  resolveDesignUiStylePattern,
} from "@/design/styles/catalog";
import { resolveMotionStackProfile } from "@/design/styles/kit/motion-stack";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { renderCssVariables } from "@/design/tokens";
import type {
  DesignBackgroundPatternTone,
  DesignEffectLevel,
  DesignPlatform,
  DesignRadiusPreset,
} from "@/lib/schemas/design";

export interface ShowcaseRenderParams {
  slug: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  effectLevel?: DesignEffectLevel | null;
  radiusPreset?: DesignRadiusPreset | null;
  backgroundPattern?: string | null;
  backgroundPatternTone?: DesignBackgroundPatternTone | null;
  hasCustomPalette?: boolean;
  hasPrimaryOverride?: boolean;
  language?: string;
}

export interface ShowcaseDocumentParams extends ShowcaseRenderParams {
  interactive?: boolean;
  motionRuntimeCode?: string | null;
  nonce?: string;
}

const LEGACY_JUMP_MAP: Record<string, string> = {
  identitas: "foundation",
  tipografi: "foundation",
  warna: "foundation",
  tombol: "interface",
  form: "interface",
  navigasi: "interface",
  "umpan-balik": "interface",
  state: "interface",
  tabel: "interface",
  crud: "interface",
  kartu: "layout",
  ikon: "icons",
  grafik: "diagram",
  gerak: "motion",
  khas: "motion",
};

const SHOWCASE_BRIDGE_SCRIPT = `(function(){
  function sanitizeSafeCss(rawCss, allowedVarPrefix, allowBridgeSelectors) {
    if (typeof rawCss !== 'string' || rawCss.length === 0 || rawCss.length > 32000) {
      return null;
    }
    if (/[<>@\\\\]|\\/\\*|\\*\\//i.test(rawCss)) {
      return null;
    }
    if (/(?:^|[^a-z-])(?:url|src|image|image-set|-webkit-image-set|-moz-image-set|expression|javascript|vbscript|behavior|-moz-binding)\\s*\\(|(?:javascript|data|vbscript):/i.test(rawCss)) {
      return null;
    }
    var blocks = [];
    var blockRe = allowBridgeSelectors
      ? /(:root(?:\\s*,\\s*\\[data-theme="dark"\\])?|\\[data-theme="dark"\\](?:\\s+body)?|body(?:\\.vk-style-[a-z0-9-]+)?(?::not\\(\\[data-vk-pattern\\]\\))?(?:\\s+\\.(?:nb|cl|gl|mx|nm)-(?:btn--(?:primary|white)|card))?|(?:html\\[data-theme="(?:light|dark)"\\]\\s+)?body\\[data-vk-pattern="[a-z0-9-]+"\\](?:\\[data-vk-pattern-tone="(?:neutral|colored)"\\])?)\\s*\\{([^{}]*)\\}/gi
      : /(:root|\\[data-theme="dark"\\]|body(?:\\.vk-style-[a-z0-9-]+)?:not\\(\\[data-vk-pattern\\]\\)|(?:html\\[data-theme="(?:light|dark)"\\]\\s+)?body\\[data-vk-pattern="[a-z0-9-]+"\\](?:\\[data-vk-pattern-tone="(?:neutral|colored)"\\])?)\\s*\\{([^{}]*)\\}/gi;
    var match;
    while ((match = blockRe.exec(rawCss)) !== null) {
      var sel = match[1];
      var decls = match[2].split(';');
      var safeLines = [];
      for (var i = 0; i < decls.length; i += 1) {
        var line = decls[i].trim();
        if (!line) continue;
        var m = /^(--[a-z0-9-]+|background|background-color|background-image|background-size|background-position|background-attachment|border-color|border-radius|color|color-scheme)\\s*:\\s*([^;{}<>@\\\\]+)$/i.exec(line);
        if (!m) continue;
        var prop = m[1].toLowerCase();
        var val = m[2].trim();
        if (!val) continue;
        if (allowedVarPrefix && prop.indexOf('--') === 0 && prop.indexOf(allowedVarPrefix) !== 0 && prop.indexOf('--vk-') !== 0) {
          continue;
        }
        safeLines.push('  ' + prop + ': ' + val + ';');
      }
      if (safeLines.length > 0) {
        blocks.push(sel + ' {\\n' + safeLines.join('\\n') + '\\n}');
      }
    }
    if (blocks.length === 0) return null;
    return blocks.join('\\n');
  }

  function showSampleToast(msg, isError) {
    if (!document || !document.body || typeof document.createElement !== 'function') return;
    var el = document.getElementById('vk-sample-feedback');
    if (!el) {
      el = document.createElement('div');
      el.id = 'vk-sample-feedback';
      el.className = 'vk-sample-feedback';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.setAttribute('data-visible', 'true');
    el.setAttribute('data-kind', isError ? 'error' : 'info');
    if (showSampleToast._timer) {
      clearTimeout(showSampleToast._timer);
    }
    showSampleToast._timer = setTimeout(function() {
      el.removeAttribute('data-visible');
    }, 2000);
  }

  function scrollToSection(sectionId) {
    var cleanId = String(sectionId || '').replace(/[^a-z0-9-]/gi, '');
    if (!cleanId) return;
    var target = document.getElementById(cleanId) || document.getElementById('vk-sec-' + cleanId);
    if (!target) return;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && window.__vkLenis && typeof window.__vkLenis.scrollTo === 'function') {
      window.__vkLenis.scrollTo(target, { offset: -12 });
    } else if (typeof target.getBoundingClientRect === 'function' && typeof window.scrollTo === 'function') {
      var rect = target.getBoundingClientRect();
      var top = Math.max(0, Math.round(rect.top + window.scrollY - 12));
      window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
    } else if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }
  }

  // Reveal animations via IntersectionObserver for kit .*-reveal elements
  if (typeof document !== 'undefined') {
    var revealEls = document.querySelectorAll('[class*="-reveal"]');
    if ('IntersectionObserver' in window && revealEls.length > 0) {
      var io = new IntersectionObserver(function(entries) {
        for (var i = 0; i < entries.length; i += 1) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add('is-in');
            io.unobserve(entries[i].target);
          }
        }
      }, { threshold: 0.12 });
      for (var ri = 0; ri < revealEls.length; ri += 1) {
        io.observe(revealEls[ri]);
      }
    } else {
      for (var rj = 0; rj < revealEls.length; rj += 1) {
        revealEls[rj].classList.add('is-in');
      }
    }
  }

  window.addEventListener('message', function(ev) {
    if (ev.source !== window.parent) return;
    var data = ev.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'vk-scroll-to' && typeof data.sectionId === 'string') {
      scrollToSection(data.sectionId);
      return;
    }

    if (data.type === 'vk-set-vars' && typeof data.css === 'string') {
      var safeVars = sanitizeSafeCss(data.css, '--vk-', false);
      if (safeVars) {
        var styleEl = document.getElementById('vk-tokens');
        if (styleEl) styleEl.textContent = safeVars;
      }
      if (typeof data.bridgeCss === 'string') {
        var bridgeEl = document.getElementById('vk-kit-bridge');
        if (bridgeEl) {
          bridgeEl.textContent = data.bridgeCss.trim() ? (sanitizeSafeCss(data.bridgeCss, '--', true) || '') : '';
        }
      }
      if (data.mode === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else if (data.mode === 'light') {
        document.documentElement.removeAttribute('data-theme');
      }
      return;
    }

    if (data.type === 'vk-set-pattern') {
      var patId = typeof data.pattern === 'string' ? data.pattern.replace(/[^a-z0-9-]/gi, '') : 'none';
      var patTone = data.tone === 'colored' ? 'colored' : 'neutral';
      if (!patId || patId === 'none') {
        document.body.removeAttribute('data-vk-pattern');
        document.body.removeAttribute('data-vk-pattern-tone');
      } else {
        document.body.setAttribute('data-vk-pattern', patId);
        document.body.setAttribute('data-vk-pattern-tone', patTone);
      }
      if (typeof data.css === 'string') {
        var patStyleEl = document.getElementById('vk-pattern');
        if (patStyleEl) {
          patStyleEl.textContent = data.css.trim() ? (sanitizeSafeCss(data.css, '--') || '') : '';
        }
      }
    }
  });

  if (typeof document.addEventListener === 'function') {
    document.addEventListener('submit', function(ev) {
      ev.preventDefault();
      ev.stopPropagation();
      showSampleToast('Form pratinjau diuji (tanpa kirim data)');
    }, true);

    document.addEventListener('click', function(ev) {
      var rawTarget = ev.target;
      if (!rawTarget || typeof rawTarget.closest !== 'function') return;

      var tabBtn = rawTarget.closest('[role="tab"][data-target], [class*="-tab"][data-target]');
      if (tabBtn) {
        ev.preventDefault();
        var targetId = tabBtn.getAttribute('data-target');
        var tabList = tabBtn.closest('[role="tablist"]') || tabBtn.parentElement;
        var tabScope = (tabList && tabList.parentElement) || document;
        if (tabList) {
          var siblings = tabList.querySelectorAll('[role="tab"], [class*="-tab"]');
          for (var ti = 0; ti < siblings.length; ti += 1) {
            siblings[ti].setAttribute('aria-selected', siblings[ti] === tabBtn ? 'true' : 'false');
          }
        }
        if (targetId) {
          var panels = tabScope.querySelectorAll('[role="tabpanel"], [class*="-tabpanel"]');
          for (var pi = 0; pi < panels.length; pi += 1) {
            panels[pi].hidden = panels[pi].id !== targetId;
          }
        }
        return;
      }

      var actionEl = rawTarget.closest('[data-vk-kit-action]');
      if (actionEl) {
        ev.preventDefault();
        ev.stopPropagation();
        var act = actionEl.getAttribute('data-vk-kit-action') || '';
        if (act === 'toggle-theme') {
          var isDark = document.documentElement.getAttribute('data-theme') === 'dark';
          if (isDark) {
            document.documentElement.removeAttribute('data-theme');
            showSampleToast('Tema pratinjau: Terang');
          } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            showSampleToast('Tema pratinjau: Gelap');
          }
          return;
        }
        if (act === 'toast-ok') {
          showSampleToast('Tersimpan');
          return;
        }
        if (act === 'toast-error') {
          showSampleToast('Gagal menyimpan', true);
          return;
        }
        if (act === 'dialog-open') {
          var dlgOpen = document.getElementById('mm');
          if (dlgOpen && typeof dlgOpen.showModal === 'function') {
            dlgOpen.showModal();
          }
          return;
        }
        if (act === 'dialog-close') {
          var dlgClose = document.getElementById('mm');
          if (dlgClose && typeof dlgClose.close === 'function') {
            dlgClose.close();
          }
          return;
        }
        if (act.indexOf('shake:') === 0) {
          var shakeCls = act.slice(6);
          if (shakeCls && actionEl.classList) {
            actionEl.classList.remove(shakeCls);
            void actionEl.offsetWidth;
            actionEl.classList.add(shakeCls);
          }
          return;
        }
      }

      var link = rawTarget.closest('a');
      if (link) {
        var href = (link.getAttribute('href') || '').trim();
        ev.preventDefault();
        if (href.length > 1 && href.charAt(0) === '#') {
          var secId = href.slice(1);
          if (secId === 'foundation' || secId === 'interface' || secId === 'layout' || secId === 'icons' || secId === 'diagram' || secId === 'motion') {
            var navGroup = link.closest('[class*="-sidenav"], [class*="-nav"]');
            if (navGroup) {
              var navLinks = navGroup.querySelectorAll('a');
              for (var ni = 0; ni < navLinks.length; ni += 1) {
                navLinks[ni].removeAttribute('aria-current');
              }
              link.setAttribute('aria-current', 'page');
            }
            scrollToSection(secId);
            return;
          }
        }
        showSampleToast('Tautan pratinjau diuji (tanpa pindah halaman)');
      }
    }, true);
  }
})();`;

const SHOWCASE_OVERRIDE_CSS = `
:where(.vk-mobile) {
  overflow-x: hidden;
}
:where(.vk-mobile .nb-app, .vk-mobile .cl-app, .vk-mobile .gl-app, .vk-mobile .mx-app, .vk-mobile .nm-app) {
  grid-template-columns: 1fr;
}
:where(.vk-mobile .nb-app__side, .vk-mobile .cl-app__side, .vk-mobile .gl-app__side, .vk-mobile .mx-app__side, .vk-mobile .nm-app__side) {
  position: static;
  min-height: 0;
  max-height: none;
  border-right: 0;
}
:where(.vk-mobile .nb-bento, .vk-mobile .cl-bento, .vk-mobile .gl-bento, .vk-mobile .mx-bento, .vk-mobile .nm-bento,
       .vk-mobile .nb-split, .vk-mobile .cl-split, .vk-mobile .gl-split, .vk-mobile .mx-split, .vk-mobile .nm-split,
       .vk-mobile .nb-grid-2, .vk-mobile .cl-grid-2, .vk-mobile .gl-grid-2, .vk-mobile .mx-grid-2, .vk-mobile .nm-grid-2) {
  grid-template-columns: 1fr;
}
:where(.vk-sample-feedback) {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 2500;
  max-width: min(320px, calc(100vw - 32px));
  padding: 9px 14px;
  border-radius: 10px;
  background-color: var(--vk-color-text, #161616);
  color: var(--vk-color-bg, #ffffff);
  font-family: system-ui, sans-serif;
  font-size: 12px;
  font-weight: 600;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
  opacity: 0;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity 150ms ease, transform 150ms ease;
}
:where(.vk-sample-feedback[data-visible="true"]) {
  opacity: 1;
  transform: translateY(0);
}
:where(.vk-sample-feedback[data-kind="error"]) {
  background-color: var(--vk-color-danger, #b91c1c);
  color: #ffffff;
}
`.trim();

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function escapeInlineScriptCode(code: string): string {
  return code.replace(/<\/script/gi, "<\\/script");
}

export function normalizeShowcaseSectionId(sectionId: string): string {
  return LEGACY_JUMP_MAP[sectionId] ?? sectionId;
}

export function renderStyleShowcaseBody(params: ShowcaseRenderParams): string {
  const styleDef = resolveDesignUiStyleBySlug(params.slug);
  const kit = resolveStyleKit(styleDef.slug);
  return `${kit.asset.spriteSvg}\n${kit.asset.catalogBodyHtml}`;
}

export function renderStyleShowcaseDocument(params: ShowcaseDocumentParams): {
  html: string;
  nonce: string;
} {
  const nonce = resolveSafeFrameNonce(params.nonce);
  const styleDef = resolveDesignUiStyleBySlug(params.slug);
  const kit = resolveStyleKit(styleDef.slug);
  const activePattern = resolveDesignUiStylePattern(
    styleDef.slug,
    params.backgroundPattern,
  );
  const patternTone: DesignBackgroundPatternTone =
    params.backgroundPatternTone === "colored" ? "colored" : "neutral";
  const cssVars = renderCssVariables(
    params.tokens,
    params.platform,
    styleDef.slug,
    params.effectLevel,
    params.radiusPreset,
  );
  const bridgeCss = [
    renderKitPaletteBridgeCss({
      uiStyle: styleDef.slug,
      tokens: params.tokens,
      hasCustomPalette: Boolean(params.hasCustomPalette),
      hasPrimaryOverride: Boolean(params.hasPrimaryOverride),
    }),
    renderKitRadiusBridgeCss({
      uiStyle: styleDef.slug,
      tokens: params.tokens,
      radiusPreset: params.radiusPreset,
    }),
  ]
    .filter(Boolean)
    .join("\n");
  const patternCss = renderBackgroundPatternCss({
    uiStyle: styleDef.slug,
    patternId: activePattern.id,
    tone: patternTone,
  });

  const interactive = params.interactive ?? true;
  const safeMotionCode =
    interactive &&
    typeof params.motionRuntimeCode === "string" &&
    params.motionRuntimeCode.trim().length > 0
      ? escapeInlineScriptCode(params.motionRuntimeCode)
      : null;
  const hasAnyScript = interactive || Boolean(safeMotionCode);
  const scriptSrcDirective = hasAnyScript
    ? `script-src 'nonce-${nonce}'`
    : "script-src 'none'";
  const csp = `default-src 'none'; base-uri 'none'; form-action 'none'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src data:; ${scriptSrcDirective}`;

  const bodyHtml = renderStyleShowcaseBody(params);
  const lang = params.language === "en" ? "en" : "id";
  const themeAttr = params.tokens.mode === "dark" ? ' data-theme="dark"' : "";
  const patternAttr =
    activePattern.id !== "none"
      ? ` data-vk-pattern="${escapeHtmlAttr(activePattern.id)}" data-vk-pattern-tone="${escapeHtmlAttr(patternTone)}"`
      : "";
  const bodyClass = `${params.platform === "mobile" ? "vk-mobile" : "vk-web"} vk-style-${styleDef.slug}`;

  const bridgeTag = interactive
    ? `<script nonce="${nonce}" id="vk-showcase-bridge-js">${SHOWCASE_BRIDGE_SCRIPT}</script>`
    : "";
  const motionTag = safeMotionCode
    ? `<script nonce="${nonce}" id="vk-motion-runtime">${safeMotionCode}</script>`
    : "";
  const motionProfileAttr = hasAnyScript
    ? (() => {
        const mp = resolveMotionStackProfile(
          styleDef.slug,
          params.effectLevel ?? "balanced",
        );
        const payload = JSON.stringify({
          lenis: mp.lenis,
          gsapWords: mp.gsapWords,
          motionCard: mp.motionCard,
        });
        return ` data-vk-motion-profile="${escapeHtmlAttr(payload)}"`;
      })()
    : "";

  const html = `<!doctype html>
<html lang="${lang}"${themeAttr}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <title>${escapeHtmlAttr(styleDef.name)} Kit</title>
  <link href="${kit.asset.googleFontsUrl}" rel="stylesheet">
  <style id="vk-tokens">${cssVars}</style>
  <style id="vk-kit-base">${kit.asset.baseCss}</style>
  <style id="vk-kit-extras">${kit.asset.extrasCss}</style>
  <style id="vk-kit-inline">${kit.asset.inlineHeadCss}</style>
  <style id="vk-kit-bridge">${bridgeCss}</style>
  <style id="vk-pattern">${patternCss}</style>
  <style id="vk-showcase-override">${SHOWCASE_OVERRIDE_CSS}</style>
</head>
<body class="${bodyClass}"${patternAttr}${motionProfileAttr}>
${bodyHtml}
${bridgeTag}
${motionTag}
</body>
</html>`;

  return { html, nonce };
}
