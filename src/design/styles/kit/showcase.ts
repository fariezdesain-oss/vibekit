import { contrastRatio, isValidHexColor } from "@/design/contrast";
import type { DesignTokens } from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { buildChartSnippets } from "@/design/styles/kit/charts";
import { ICON_NAMES, renderIconWithDna } from "@/design/styles/kit/icons";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { StyleKitSpec } from "@/design/styles/kit/types";
import type { DesignEffectLevel, DesignPlatform } from "@/lib/schemas/design";

export interface ShowcaseRenderParams {
  slug: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  effectLevel?: DesignEffectLevel | null;
  language?: string;
}

export interface ShowcaseDocumentParams extends ShowcaseRenderParams {
  interactive?: boolean;
  motionRuntimeCode?: string | null;
  nonce?: string;
}

const SHOWCASE_BRIDGE_SCRIPT = `(function(){
  function sanitizeVkTokensCss(rawCss) {
    if (typeof rawCss !== 'string' || rawCss.length === 0 || rawCss.length > 24000) {
      return null;
    }
    if (/[<>@\\\\]|\\/\\*|\\*\\//i.test(rawCss)) {
      return null;
    }
    if (/(?:^|[^a-z-])(?:url|src|image|image-set|-webkit-image-set|-moz-image-set|expression|javascript|vbscript|behavior|-moz-binding)\\s*\\(|(?:javascript|data|vbscript):/i.test(rawCss)) {
      return null;
    }
    var rootMatch = /^\\s*:root\\s*\\{([^{}]*)\\}\\s*$/.exec(rawCss);
    if (!rootMatch) {
      return null;
    }
    var decls = rootMatch[1].split(';');
    var safeLines = [];
    for (var i = 0; i < decls.length; i += 1) {
      var line = decls[i].trim();
      if (!line) continue;
      var m = /^(--vk-[a-z0-9-]+)\\s*:\\s*([^;{}<>@\\\\]+)$/i.exec(line);
      if (!m) continue;
      var prop = m[1].toLowerCase();
      var val = m[2].trim();
      if (!val) continue;
      safeLines.push('  ' + prop + ': ' + val + ';');
    }
    if (safeLines.length === 0) {
      return null;
    }
    return ':root {\\n' + safeLines.join('\\n') + '\\n}';
  }

  function showSampleToast(msg) {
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
    if (showSampleToast._timer) {
      clearTimeout(showSampleToast._timer);
    }
    showSampleToast._timer = setTimeout(function() {
      el.removeAttribute('data-visible');
    }, 1800);
  }

  function closeOpenDropdowns(exceptEl) {
    var closed = false;
    if (typeof document.querySelectorAll === 'function') {
      var openDropdowns = document.querySelectorAll('.vk-dropdown[open]');
      for (var i = 0; i < openDropdowns.length; i += 1) {
        if (exceptEl && openDropdowns[i] === exceptEl) continue;
        openDropdowns[i].removeAttribute('open');
        closed = true;
      }
    }
    return closed;
  }

  function closeOpenModals() {
    var closed = false;
    if (typeof document.querySelectorAll === 'function') {
      var openModals = document.querySelectorAll('.vk-modal[data-open="true"]');
      for (var i = 0; i < openModals.length; i += 1) {
        openModals[i].removeAttribute('data-open');
        closed = true;
      }
    }
    var hash = window.location && window.location.hash ? window.location.hash.slice(1) : '';
    if (hash && typeof document.getElementById === 'function') {
      var modalEl = document.getElementById(hash);
      if (modalEl && modalEl.classList && modalEl.classList.contains('vk-modal')) {
        closed = true;
        try {
          window.location.hash = 'vk-close';
        } catch (_e) {
          // Ignore opaque frame hash restriction
        }
      }
    }
    return closed;
  }

  function pulsePressed(el) {
    if (!el || !el.classList) return;
    el.classList.add('vk-btn-pressed');
    setTimeout(function() {
      if (el.classList) el.classList.remove('vk-btn-pressed');
    }, 180);
  }

  function setGroupCurrent(trigger, groupSelector, itemSelector) {
    if (!trigger || typeof trigger.closest !== 'function') return false;
    var group = trigger.closest(groupSelector);
    if (!group || typeof group.querySelectorAll !== 'function') return false;
    var items = group.querySelectorAll(itemSelector);
    for (var i = 0; i < items.length; i += 1) {
      items[i].removeAttribute('aria-current');
    }
    trigger.setAttribute('aria-current', 'page');
    return true;
  }

  function toggleChipActive(chip) {
    if (!chip || !chip.parentElement || typeof chip.parentElement.querySelectorAll !== 'function') return;
    var siblings = chip.parentElement.querySelectorAll('.vk-chip');
    for (var i = 0; i < siblings.length; i += 1) {
      siblings[i].removeAttribute('data-active');
    }
    chip.setAttribute('data-active', 'true');
  }

  window.addEventListener('message', function(ev) {
    if (ev.source !== window.parent) return;
    var data = ev.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'vk-scroll-to' && typeof data.sectionId === 'string') {
      var cleanId = data.sectionId.replace(/[^a-z0-9-]/gi, '');
      if (!cleanId) return;
      var target = document.getElementById('vk-sec-' + cleanId);
      if (target) {
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!reduce && window.__vkLenis && typeof window.__vkLenis.scrollTo === 'function') {
          window.__vkLenis.scrollTo(target, { offset: -16 });
        } else if (typeof target.getBoundingClientRect === 'function' && typeof window.scrollTo === 'function') {
          var rect = target.getBoundingClientRect();
          var top = Math.max(0, Math.round(rect.top + window.scrollY - 16));
          window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
        } else if (typeof target.scrollIntoView === 'function') {
          target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
        }
      }
    } else if (data.type === 'vk-set-vars' && typeof data.css === 'string') {
      var safeCss = sanitizeVkTokensCss(data.css);
      if (!safeCss) return;
      var styleEl = document.getElementById('vk-tokens');
      if (styleEl) {
        styleEl.textContent = safeCss;
      }
    }
  });

  window.addEventListener('keydown', function(ev) {
    if (ev.key !== 'Escape') return;
    if (closeOpenDropdowns(null)) {
      ev.preventDefault();
      showSampleToast('Pilihan ditutup');
      return;
    }
    if (closeOpenModals()) {
      ev.preventDefault();
      showSampleToast('Modal ditutup');
    }
  });

  function handleSampleFormFeedback(form) {
    var insideModal = Boolean(form && typeof form.closest === 'function' && form.closest('.vk-modal'));
    if (insideModal) {
      closeOpenModals();
      showSampleToast('Contoh form modal diuji (mode uji tanpa pindah halaman)');
    } else {
      showSampleToast('Contoh form diuji (mode uji tanpa pindah halaman)');
    }
  }

  if (typeof document.addEventListener === 'function') {
    document.addEventListener('submit', function(ev) {
      ev.preventDefault();
      ev.stopPropagation();
      handleSampleFormFeedback(ev.target);
    }, true);

    document.addEventListener('auxclick', function(ev) {
      var t = ev.target && typeof ev.target.closest === 'function'
        ? ev.target.closest('a, button, input[type="submit"], input[type="button"], [role="button"]')
        : null;
      if (t) {
        ev.preventDefault();
        ev.stopPropagation();
      }
    }, true);

    document.addEventListener('click', function(ev) {
      var rawTarget = ev.target;
      if (!rawTarget || typeof rawTarget.closest !== 'function') return;

      var ddOption = rawTarget.closest('.vk-dropdown-option');
      if (ddOption) {
        ev.preventDefault();
        ev.stopPropagation();
        var ddOwner = ddOption.closest('.vk-dropdown');
        if (ddOwner) {
          var optVal = typeof ddOption.getAttribute === 'function'
            ? (ddOption.getAttribute('data-value') || '')
            : '';
          var labelEl = typeof ddOption.querySelector === 'function'
            ? ddOption.querySelector('.vk-dropdown-option-label')
            : null;
          var labelTextVal = ((labelEl ? labelEl.textContent : ddOption.textContent) || '').trim();
          var valEl = typeof ddOwner.querySelector === 'function'
            ? ddOwner.querySelector('.vk-dropdown-value')
            : null;
          if (valEl && labelTextVal) {
            valEl.textContent = labelTextVal;
          }
          if (optVal && typeof ddOwner.setAttribute === 'function') {
            ddOwner.setAttribute('data-value', optVal);
          }
          if (typeof ddOwner.querySelectorAll === 'function') {
            var allOpts = ddOwner.querySelectorAll('.vk-dropdown-option');
            for (var oi = 0; oi < allOpts.length; oi += 1) {
              allOpts[oi].setAttribute('aria-selected', allOpts[oi] === ddOption ? 'true' : 'false');
            }
          }
          ddOwner.removeAttribute('open');
          showSampleToast('Pilihan diubah: ' + (labelTextVal || optVal));
        }
        return;
      }

      var ddTrigger = rawTarget.closest('.vk-dropdown-trigger');
      if (ddTrigger) {
        var currentDd = ddTrigger.closest('.vk-dropdown');
        closeOpenDropdowns(currentDd);
        return;
      }

      if (!rawTarget.closest('.vk-dropdown')) {
        closeOpenDropdowns(null);
      }

      var link = rawTarget.closest('a');
      var trigger = rawTarget.closest('a, button, input[type="submit"], input[type="button"], [role="button"], .vk-chip');
      if (!trigger) return;

      if (link) {
        ev.preventDefault();
      }

      if (trigger.disabled || (typeof trigger.getAttribute === 'function' && trigger.getAttribute('aria-disabled') === 'true')) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }

      var tag = trigger.tagName ? trigger.tagName.toLowerCase() : '';
      var typeAttr = typeof trigger.getAttribute === 'function'
        ? (trigger.getAttribute('type') || '').toLowerCase()
        : '';
      var formOwner = typeof trigger.closest === 'function' ? trigger.closest('form') : null;
      var isSubmitControl =
        (tag === 'input' && typeAttr === 'submit') ||
        (tag === 'button' && Boolean(formOwner) && typeAttr !== 'button' && typeAttr !== 'reset');

      if (isSubmitControl) {
        ev.preventDefault();
      }
      ev.stopPropagation();

      pulsePressed(trigger);

      if (link) {
        var href = (link.getAttribute('href') || '').trim();
        if (href === '#vk-close' || href === '#' || (typeof link.closest === 'function' && link.closest('.vk-modal') && !/^#vk-modal-/i.test(href))) {
          closeOpenModals();
          showSampleToast('Dialog ditutup');
          return;
        }
        if (href.indexOf('#vk-modal-') === 0) {
          var modalNode = typeof document.getElementById === 'function' ? document.getElementById(href.slice(1)) : null;
          if (modalNode) {
            closeOpenModals();
            modalNode.setAttribute('data-open', 'true');
            showSampleToast('Modal pratinjau dibuka (klik Tutup atau Esc)');
            return;
          }
        }
        if (
          setGroupCurrent(link, '.vk-nav', 'a, button') ||
          setGroupCurrent(link, '.vk-sidebar', 'a, button') ||
          setGroupCurrent(link, '.vk-pagination', 'a, button') ||
          setGroupCurrent(link, '.vk-breadcrumb', 'a')
        ) {
          showSampleToast('Menu aktif diperbarui (tanpa pindah halaman)');
          return;
        }
        showSampleToast('Efek tautan diuji (tanpa pindah halaman)');
        return;
      }

      if (isSubmitControl) {
        handleSampleFormFeedback(formOwner);
        return;
      }

      if (trigger.classList && trigger.classList.contains('vk-chip')) {
        toggleChipActive(trigger);
        showSampleToast('Status chip filter diubah');
        return;
      }

      var labelText = (trigger.textContent || (typeof trigger.getAttribute === 'function' ? trigger.getAttribute('aria-label') : '') || 'Kontrol').trim().slice(0, 36);
      showSampleToast('Efek klik: ' + labelText);
    }, true);
  }
})();`;

const SHOWCASE_LAYOUT_CSS = `
:where(.vk-showcase) {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--vk-space-6, 32px) var(--vk-space-5, 24px) var(--vk-space-7, 48px);
  display: flex;
  flex-direction: column;
  gap: var(--vk-dna-section-gap, var(--vk-space-6, 32px));
}
:where(.vk-showcase.vk-mobile, .vk-mobile .vk-showcase) {
  max-width: 100%;
  padding: var(--vk-space-5, 24px) var(--vk-space-3, 12px) var(--vk-space-6, 32px);
  gap: var(--vk-space-5, 24px);
}
:where(.vk-showcase-sec) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
  scroll-margin-top: var(--vk-space-4, 16px);
}
:where(.vk-showcase-hero-head) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
  border-bottom: 1px solid var(--vk-color-border);
  padding-bottom: var(--vk-space-4, 16px);
}
:where(.vk-showcase-sec-head) {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--vk-space-2, 8px);
  border-bottom: 1px solid var(--vk-color-border);
  padding-bottom: var(--vk-space-2, 8px);
}
:where(.vk-showcase-h1) {
  margin: 0;
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-2xl);
  line-height: 1.15;
  color: var(--vk-color-text);
}
:where(.vk-showcase-h2) {
  margin: 0;
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-lg);
  line-height: 1.25;
  color: var(--vk-color-text);
}
:where(.vk-showcase-h3) {
  margin: 0 0 var(--vk-space-2, 8px) 0;
  font-family: var(--vk-font-display);
  font-size: var(--vk-text-md);
  line-height: 1.3;
  color: var(--vk-color-text);
}
:where(.vk-showcase-muted) {
  margin: 0;
  font-size: var(--vk-text-xs);
  color: var(--vk-color-muted);
  line-height: 1.45;
}
:where(.vk-showcase-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: var(--vk-space-3, 12px);
}
:where(.vk-showcase.vk-mobile .vk-showcase-grid, .vk-mobile .vk-showcase-grid) {
  grid-template-columns: minmax(0, 1fr);
}
:where(.vk-showcase-row) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--vk-space-3, 12px);
}
:where(.vk-showcase-stack) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
}
:where(.vk-showcase-swatch) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-3, 12px);
  border-radius: var(--vk-radius-sm);
  border: 1px solid var(--vk-color-border);
  background-color: var(--vk-color-surface);
}
:where(.vk-showcase-swatch-bar) {
  height: 40px;
  border-radius: var(--vk-radius-sm);
  border: 1px solid var(--vk-color-border);
  display: flex;
  align-items: center;
  padding: 0 var(--vk-space-3, 12px);
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
  font-weight: 600;
}
:where(.vk-showcase-icon-grid) {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: var(--vk-space-2, 8px);
}
:where(.vk-showcase-icon-tile) {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--vk-space-2, 8px);
  padding: var(--vk-space-3, 12px) var(--vk-space-2, 8px);
  border: 1px solid var(--vk-color-border);
  border-radius: var(--vk-radius-sm);
  background-color: var(--vk-color-surface);
  color: var(--vk-color-text);
  font-size: var(--vk-text-xs);
  text-align: center;
}
:where(.vk-table-wrap) {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--vk-color-border);
  border-radius: var(--vk-radius-md);
  background-color: var(--vk-color-surface);
}
@media (hover: hover) and (pointer: fine) {
  :where(.vk-showcase .vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
    transform: var(--vk-btn-hover-transform);
  }
}
:where(.vk-showcase .vk-btn:active:not(:disabled):not([aria-disabled="true"])) {
  transform: var(--vk-btn-active-transform);
}
:where(.vk-showcase .vk-btn:focus-visible) {
  outline: 2px solid var(--vk-color-accent);
  outline-offset: 2px;
}
:where(.vk-showcase .vk-input--error) {
  border-color: var(--vk-color-danger);
}
:where(.vk-showcase-mono) {
  font-family: var(--vk-font-mono);
  font-size: var(--vk-text-xs);
}
:where(.vk-showcase-sig) {
  border-radius: var(--vk-radius-md);
  scroll-margin-top: var(--vk-space-4, 16px);
}
:where(.vk-sample-feedback) {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 80;
  max-width: min(320px, calc(100vw - 32px));
  padding: 8px 12px;
  border-radius: var(--vk-dna-radius-chip, 8px);
  background-color: var(--vk-color-text);
  color: var(--vk-color-bg);
  font-family: var(--vk-font-body);
  font-size: var(--vk-text-xs);
  font-weight: 500;
  border: 1px solid var(--vk-color-border);
  opacity: 0;
  pointer-events: none;
  transform: translateY(6px);
  transition: opacity var(--vk-dur-fast) var(--vk-ease), transform var(--vk-dur-fast) var(--vk-ease);
}
:where(.vk-sample-feedback[data-visible="true"]) {
  opacity: 1;
  transform: translateY(0);
}
@media (prefers-reduced-motion: reduce) {
  :where(.vk-showcase .vk-btn, .vk-showcase .vk-enter, .vk-sample-feedback) {
    animation: none;
    transition: none;
  }
}
`.trim();

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatContrastReadout(fg: string, bg: string): string {
  if (!isValidHexColor(fg) || !isValidHexColor(bg)) {
    return "N/A";
  }
  const ratio = contrastRatio(fg, bg);
  const grade = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : "Rendah";
  return `${ratio.toFixed(2)}:1 (${grade})`;
}

type SignatureBlockRenderer = (kit: StyleKitSpec, baseAttrs: string) => string;

const SIGNATURE_BLOCK_RENDERERS: Partial<
  Record<DesignUiStyleSlug, SignatureBlockRenderer>
> = {
  minimalism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-minimal-canvas">
    <p class="vk-showcase-muted">Blok khas: skala ruang kosong dan satu CTA primer</p>
    <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-2, 8px);">Fokus tunggal tanpa ornamen pesaing</h3>
    <p style="margin:0 0 var(--vk-space-4, 16px) 0;max-width:48ch;">Ruang kosong minimal enam puluh persen menjaga mata langsung tertuju pada ringkasan singkat dan satu tindakan utama.</p>
    <button type="button" class="vk-btn vk-btn--primary">Terbitkan draf</button>
  </div>
</div>`,

  "flat-design": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-flat-tiles">
    <div class="vk-sig-flat-tile vk-sig-flat-tile--primary">
      <p style="margin:0;font-size:var(--vk-text-xs);font-weight:600;">Blok primer solid</p>
      <h3 style="margin:var(--vk-space-1, 4px) 0 0 0;font-size:var(--vk-text-md);">Nol bayangan, nol gradien</h3>
    </div>
    <div class="vk-sig-flat-tile">
      <p class="vk-showcase-muted">Pemisahan bidang</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Kontras antarblok memakai warna permukaan datar yang tegas.</p>
    </div>
  </div>
</div>`,

  "flat-2-0": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-flat2-grid">
    <div class="vk-card vk-card--flat">
      <p class="vk-showcase-muted">Elevasi tingkat 0</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Permukaan dasar tanpa bayangan untuk konteks sekunder.</p>
    </div>
    <div class="vk-card vk-card--raised">
      <p class="vk-showcase-muted">Elevasi mikro tingkat 1</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Kartu aktif terangkat halus saat disorot kursor.</p>
    </div>
  </div>
</div>`,

  "swiss-typographic": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-swiss-grid">
    <div class="vk-sig-swiss-index">01</div>
    <div class="vk-sig-swiss-body">
      <p class="vk-showcase-muted">Blok khas: grid 12 kolom dan indeks angka besar</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Presisi tipografi rata kiri</h3>
      <p style="margin:0;">Garis aturan tipis membagi modul informasi secara matematis tanpa sudut bulat berlebih.</p>
    </div>
  </div>
</div>`,

  skeuomorphism: (kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-skeuo-deck">
    <div>
      <p class="vk-showcase-muted">Blok khas: knob instrumen dan sakelar taktil</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Kontrol fisik berbingkai bevel</h3>
    </div>
    <div class="vk-showcase-row">
      <span class="vk-sig-skeuo-dial">75%</span>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">${renderIconWithDna("pengaturan", kit.dna.icon, 16)}<span>Kalibrasi</span></button>
    </div>
  </div>
</div>`,

  neumorphism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-neu-well vk-showcase-row" style="justify-content:space-between;">
    <div>
      <p class="vk-showcase-muted">Blok khas: wadah tenggelam dan tombol timbul lunak</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Permukaan seragam dibentuk oleh dua bayangan berlawanan arah.</p>
    </div>
    <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Tekan lembut</button>
  </div>
</div>`,

  glassmorphism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-glass-stage">
    <div class="vk-sig-glass-pane">
      <p class="vk-showcase-muted">Blok khas: kartu kaca berlapis (maksimal 2 permukaan blur)</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-2, 8px);">Kejernihan teks di atas lapisan tembus pandang</h3>
      <p style="margin:0 0 var(--vk-space-3, 12px) 0;">Latar gradien lembut memberi kedalaman sementara sorotan tepi atas memisahkan panel aktif dengan kontras teks penuh.</p>
      <button type="button" class="vk-btn vk-btn--primary">Tinjau lapisan</button>
    </div>
  </div>
</div>`,

  claymorphism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-card vk-showcase-stack">
    <p class="vk-showcase-muted">Blok khas: avatar inisial dan chip menggembung</p>
    <div class="vk-sig-clay-row">
      <span class="vk-sig-clay-avatar" aria-hidden="true">RP</span>
      <span class="vk-sig-clay-chip">Draf tervalidasi</span>
      <span class="vk-sig-clay-chip">Radius empuk 24px</span>
    </div>
  </div>
</div>`,

  "liquid-glass": (kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-liquid-capsule vk-showcase-stack">
    <p class="vk-showcase-muted">Blok khas: kapsul specular dan transisi morf cair</p>
    <div class="vk-showcase-row">
      <span class="vk-sig-liquid-pill">${renderIconWithDna("rumah", kit.dna.icon, 16)}<span>Ringkasan</span></span>
      <span class="vk-sig-liquid-pill">${renderIconWithDna("grafik", kit.dna.icon, 16)}<span>Analitik</span></span>
      <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Terapkan gaya</button>
    </div>
  </div>
</div>`,

  brutalism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-brutal-grid">
    <div class="vk-sig-brutal-cell">
      <p class="vk-showcase-muted">Blok tabrakan 0px</p>
      <h3 class="vk-showcase-h3" style="margin:var(--vk-space-1, 4px) 0 0 0;">Garis tegas tanpa blur</h3>
    </div>
    <div class="vk-sig-brutal-cell">
      <p style="margin:0 0 var(--vk-space-2, 8px) 0;">Sudut mutlak 0px dengan pembalikan kontras langsung saat disentuh.</p>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Eksekusi blok</button>
    </div>
  </div>
</div>`,

  neubrutalism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-card" style="background-color:var(--vk-color-surface-alt);">
    <div class="vk-showcase-row" style="justify-content:space-between;">
      <div>
        <p class="vk-showcase-muted">Blok khas: stiker badge dan bayangan keras offset</p>
        <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-2, 8px);">Kontras blok tegas dengan tepi 2px</h3>
      </div>
      <span class="vk-sig-sticker">EDISI PILOT</span>
    </div>
    <p style="margin:var(--vk-space-3, 12px) 0;">Kartu memakai bayangan keras 4px tanpa blur dan tombol menutup offset saat ditekan.</p>
    <button type="button" class="vk-btn vk-btn--primary">Uji tekan blok</button>
  </div>
</div>`,

  maximalism: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-max-stack">
    <div class="vk-sig-max-card">
      <span class="vk-showcase-muted">Blok khas: angka raksasa (contoh)</span>
      <div class="vk-sig-max-num">04</div>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Tahap prioritas utama aktif pada papan proyek.</p>
    </div>
    <div class="vk-sig-max-card">
      <span class="vk-badge">Lapisan ganda</span>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-2, 8px);">Komposisi padat berbingkai tegas</h3>
      <p class="vk-showcase-muted">Warna primer dan aksen dipakai serempak untuk memandu fokus.</p>
    </div>
  </div>
</div>`,

  "retro-y2k": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-y2k-chrome">
    <div class="vk-sig-y2k-bar">
      <span>PORTAL_MODUL // STATUS: SIAP</span>
      <span>REV 2.0</span>
    </div>
    <div style="padding:var(--vk-space-4, 16px);">
      <p style="margin:0 0 var(--vk-space-3, 12px) 0;">Bingkai krom dan bevel atas kapsul menjaga nuansa antarmuka portal awal tahun 2000 tanpa titik lampu lalu lintas.</p>
      <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Buka modul</button>
    </div>
  </div>
</div>`,

  "cyberpunk-scifi": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-hud-panel">
    <p class="vk-showcase-muted">Blok khas: panel HUD bersudut dan metrik teknis</p>
    <div class="vk-sig-hud-metrics">
      <div class="vk-sig-hud-cell">
        <span class="vk-showcase-muted">MODE</span>
        <div style="font-weight:700;">ONLINE [CONTOH]</div>
      </div>
      <div class="vk-sig-hud-cell">
        <span class="vk-showcase-muted">LATENSI</span>
        <div style="font-weight:700;">18 MS [CONTOH]</div>
      </div>
    </div>
  </div>
</div>`,

  "vaporwave-synthwave": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-vapor-stage">
    <div class="vk-sig-vapor-card">
      <p class="vk-showcase-muted">Blok khas: pita senja dan grid perspektif (latar bergradien terukur)</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Atmosfer retro 80-an dengan kartu baca solid</h3>
      <p style="margin:0;">Teks berada di atas permukaan kartu solid agar kontras tetap aman di atas pola grid.</p>
    </div>
  </div>
</div>`,

  "pixel-art-8bit": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-card">
    <div class="vk-showcase-row" style="justify-content:space-between;">
      <div>
        <p class="vk-showcase-muted">Blok khas: bar HP/XP berpetak dan transisi steps()</p>
        <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-2, 8px);">Status dialog 8-bit sudut 0px</h3>
      </div>
      <span class="vk-badge">Data contoh</span>
    </div>
    <div class="vk-showcase-stack" style="margin:var(--vk-space-3, 12px) 0;">
      <div>
        <div class="vk-showcase-row" style="justify-content:space-between;margin-bottom:var(--vk-space-1, 4px);">
          <span class="vk-showcase-mono">HP 80 / 100</span>
          <span class="vk-showcase-mono">XP 64 / 100</span>
        </div>
        <div class="vk-sig-pixel-meter" role="progressbar" aria-valuenow="64" aria-valuemin="0" aria-valuemax="100" aria-label="Progres XP contoh">
          <div class="vk-sig-pixel-fill" style="--v:64;"></div>
        </div>
      </div>
      <div>
        <span class="vk-sig-pixel-step" tabindex="0">Arahkan untuk geser steps(4)</span>
      </div>
    </div>
  </div>
</div>`,

  bauhaus: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-bauhaus-panel">
    <div>
      <p class="vk-showcase-muted">Blok khas: komposisi bentuk dasar geometris</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Lingkaran, persegi, dan garis tegas</h3>
    </div>
    <div class="vk-sig-bauhaus-shapes" aria-hidden="true">
      <span class="vk-sig-bauhaus-circle"></span>
      <span class="vk-sig-bauhaus-square"></span>
    </div>
  </div>
</div>`,

  "bento-grid": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-bento-grid">
    <div class="vk-sig-bento-tile vk-sig-bento-tile--wide">
      <p class="vk-showcase-muted">Ubin Bento 2x1</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Ringkasan pesanan aktif</h3>
      <p style="margin:0;">Proporsi ubin berbeda mengikuti bobot isi tanpa memperumit hierarki.</p>
    </div>
    <div class="vk-sig-bento-tile">
      <p class="vk-showcase-muted">Ubin 1x1</p>
      <strong style="display:block;margin-top:var(--vk-space-1, 4px);font-size:var(--vk-text-lg);">12 item (contoh)</strong>
    </div>
  </div>
</div>`,

  "material-design": (kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-m3-row">
    <div>
      <p class="vk-showcase-muted">Blok khas: permukaan tonal bertingkat dan tombol aksi mengambang</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Lapisan kontainer tonal M3</h3>
    </div>
    <button type="button" class="vk-btn vk-btn--primary vk-sig-m3-fab">${renderIconWithDna("tambah", kit.dna.icon, 18)}<span>Buat entri</span></button>
  </div>
</div>`,

  "fluent-design": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-fluent-list">
    <div class="vk-sig-fluent-item">
      <span>Aturan validasi harga grosir</span>
      <span class="vk-badge">Aktif</span>
    </div>
    <div class="vk-sig-fluent-item">
      <span>Sinkronisasi inventaris cabang</span>
      <span class="vk-badge">Siap tinjau</span>
    </div>
  </div>
</div>`,

  "spatial-ui": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-spatial-window">
    <p class="vk-showcase-muted">Blok khas: lapisan kedalaman Z dan jendela kapsul melayang</p>
    <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Panel mengambang dengan respons skala halus</h3>
    <p style="margin:0;">Arahkan kursor ke panel untuk melihat transisi elevasi di sumbu kedalaman.</p>
  </div>
</div>`,

  "editorial-magazine": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <article class="vk-sig-editorial-article">
    <p class="vk-showcase-muted">Blok khas: huruf awal besar dan kutipan editorial</p>
    <p class="vk-sig-editorial-dropcap" style="margin:var(--vk-space-2, 8px) 0 0 0;line-height:1.6;">Struktur halaman publikasi menempatkan tipografi sebagai pembawa ritme utama sehingga pembaca langsung menangkap inti laporan tanpa kotak dekoratif.</p>
    <blockquote class="vk-sig-editorial-quote">Kejelasan struktur tulisan menentukan kecepatan keputusan pembaca.</blockquote>
  </article>
</div>`,

  "dark-mode": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-dark-tiers">
    <div class="vk-sig-dark-tier">
      <p class="vk-showcase-muted">Lapisan 01</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Permukaan dasar gelap nyaman di mata.</p>
    </div>
    <div class="vk-card vk-card--raised">
      <p class="vk-showcase-muted">Lapisan 02</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Kartu terangkat dibedakan kecerahan tonal.</p>
    </div>
  </div>
</div>`,

  monochromatic: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-mono-scale">
    <div class="vk-sig-mono-step">Nada 10%</div>
    <div class="vk-sig-mono-step">Nada sekunder</div>
    <div class="vk-sig-mono-step vk-sig-mono-step--solid">Nada primer</div>
  </div>
</div>`,

  "high-contrast": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-hc-box vk-showcase-row" style="justify-content:space-between;">
    <div>
      <p style="margin:0;font-weight:700;">Cincin fokus 3px dan border kontras maksimum</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Setiap kontrol memakai garis tepi 2px agar terbaca di semua kondisi cahaya.</p>
    </div>
    <button type="button" class="vk-btn vk-btn--primary">Uji fokus Tab</button>
  </div>
</div>`,

  "aurora-mesh-gradient": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-aurora-stage">
    <div class="vk-sig-aurora-card">
      <p class="vk-showcase-muted">Blok khas: latar mesh statis dengan kartu baca solid</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Atmosfer gradien lembut tanpa animasi liar</h3>
      <p style="margin:0;">Teks ditempatkan di dalam kartu solid agar kontras tetap aman di atas latar mesh.</p>
    </div>
  </div>
</div>`,

  "organic-hand-drawn": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-hand-note">
    <p class="vk-showcase-muted">Blok khas: tepi sketsa asimetris dan garis bawah bergelombang</p>
    <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Catatan lapangan hangat</h3>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 12" width="180" height="12" aria-hidden="true" style="display:block;margin-bottom:var(--vk-space-2, 8px);">
      <path d="M2 7 Q 22 2 44 7 T 88 7 T 132 7 T 176 7" fill="none" stroke="var(--vk-color-primary)" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
    <p style="margin:0;">Sudut organik meniru potongan kertas catatan pena yang akrab.</p>
  </div>
</div>`,

  "corporate-memphis": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-memphis-banner">
    <div>
      <p class="vk-showcase-muted">Blok khas: bentuk geometris abstrak terkait isi</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Komunikasi produk ramah dengan warna blok datar</h3>
    </div>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 64" width="96" height="64" aria-hidden="true">
      <circle cx="28" cy="34" r="22" fill="var(--vk-color-primary)"/>
      <rect x="46" y="12" width="36" height="36" rx="8" fill="var(--vk-color-accent)"/>
      <polygon points="36,54 58,20 78,54" fill="var(--vk-color-surface)" stroke="var(--vk-color-text)" stroke-width="2"/>
    </svg>
  </div>
</div>`,

  "isometric-3d": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-iso-deck">
    <div class="vk-sig-iso-tile">
      <p class="vk-showcase-muted">Ubin isometrik 01</p>
      <strong style="display:block;margin-top:var(--vk-space-1, 4px);">Lapisan depan</strong>
    </div>
    <div class="vk-sig-iso-tile">
      <p class="vk-showcase-muted">Ubin isometrik 02</p>
      <strong style="display:block;margin-top:var(--vk-space-1, 4px);">Bibir ekstrusi 5px</strong>
    </div>
  </div>
</div>`,

  "collage-scrapbook": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-scrap-card">
    <span class="vk-sig-scrap-tape">TEMPELAN CATATAN</span>
    <h3 class="vk-showcase-h3" style="margin:0 0 var(--vk-space-1, 4px) 0;">Kartu miring yang melurus saat hover</h3>
    <p style="margin:0;">Hanya kartu sorotan yang miring ringan sementara tabel dan formulir tetap tegak.</p>
  </div>
</div>`,

  "kinetic-typography": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-kinetic-hero">
    <p class="vk-showcase-muted">Blok khas: judul display besar bergerak saat hover</p>
    <div class="vk-sig-kinetic-word">RITME HURUF AKTIF</div>
    <p class="vk-showcase-muted" style="margin-top:var(--vk-space-2, 8px);">Arahkan kursor untuk menggeser judul; berhenti otomatis pada mode hemat gerak.</p>
  </div>
</div>`,

  scrollytelling: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-story-rail">
    <div class="vk-sig-story-step">
      <span class="vk-sig-story-num">01</span>
      <strong>Tentukan konteks masalah</strong>
      <p class="vk-showcase-muted" style="margin:var(--vk-space-1, 4px) 0 0 0;">Bab pembuka merangkum kebutuhan utama pengguna.</p>
    </div>
    <div class="vk-sig-story-step">
      <span class="vk-sig-story-num">02</span>
      <strong>Validasi alur keputusan</strong>
      <p class="vk-showcase-muted" style="margin:var(--vk-space-1, 4px) 0 0 0;">Tahap lanjutan menuntun pembaca ke aksi nyata.</p>
    </div>
  </div>
</div>`,

  "gamified-ui": (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-gamified-quest vk-showcase-stack">
    <div class="vk-showcase-row" style="justify-content:space-between;">
      <strong>Misi harian: Verifikasi kas awal (Contoh)</strong>
      <span class="vk-badge">+68 XP (contoh)</span>
    </div>
    <div class="vk-sig-gamified-xp" role="progressbar" aria-valuenow="68" aria-valuemin="0" aria-valuemax="100" aria-label="Progres XP misi contoh">
      <div class="vk-sig-gamified-xp-fill" style="--v:68;"></div>
    </div>
  </div>
</div>`,

  "generative-ai-adaptive": (kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-showcase-stack">
    <div class="vk-sig-ai-command">
      ${renderIconWithDna("cari", kit.dna.icon, 18)}
      <span style="flex:1;min-width:160px;">Ringkas catatan revisi minggu ini berdasarkan prioritas...</span>
      <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Terapkan saran</button>
    </div>
    <div class="vk-sig-ai-suggestion">
      <p class="vk-showcase-muted">Kartu saran terstruktur (tanpa ikon kilau)</p>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;">Usulan penyesuaian: rapikan dua kolom ringkasan agar mudah dipindai di ponsel.</p>
    </div>
  </div>
</div>`,

  "material-you": (kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-m3y-tonal">
    <div>
      <p class="vk-showcase-muted">Blok khas: palet tonal dari primer fondasi</p>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Kontainer tonal dinamis</h3>
    </div>
    <button type="button" class="vk-btn vk-btn--primary vk-sig-m3y-fab">${renderIconWithDna("tambah", kit.dna.icon, 18)}<span>Aksi utama</span></button>
  </div>
</div>`,

  terminal: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-terminal-shell vk-showcase-stack">
    <p class="vk-showcase-muted">Blok khas: panel prompt monospace terstruktur (tanpa titik lampu palsu)</p>
    <div class="vk-sig-terminal-prompt">
      <span>&gt;</span>
      <label for="vk-sig-term-cmd" style="font-weight:600;">Perintah:</label>
      <input id="vk-sig-term-cmd" class="vk-input" type="text" value="status --ringkas" style="flex:1;min-width:140px;">
      <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Jalankan</button>
    </div>
  </div>
</div>`,

  manga: (_kit, baseAttrs) => `<div ${baseAttrs}>
  <div class="vk-sig-manga-panel vk-showcase-stack">
    <div class="vk-showcase-row" style="justify-content:space-between;">
      <span class="vk-sig-manga-bubble">Catatan panel tinta 3px</span>
      <span class="vk-badge">Halftone terbatas</span>
    </div>
    <p style="margin:0;">Pola titik halftone dibatasi hanya di panel sorotan agar paragraf isi tetap jernih dibaca.</p>
  </div>
</div>`,
};

function renderDefaultSignatureBlock(kit: StyleKitSpec, baseAttrs: string): string {
  return `<div ${baseAttrs}>
  <div class="vk-card vk-card--flat">
    <p class="vk-showcase-muted">Blok khas gaya: ${escapeHtml(kit.signatureBlocks.join(", "))}</p>
    <p style="margin:var(--vk-space-2, 8px) 0 0 0;">${escapeHtml(kit.rationale.depth)}</p>
  </div>
</div>`;
}

function renderSignatureBlock(kit: StyleKitSpec): string {
  const blockAttr = escapeHtml(kit.signatureBlocks.join(" "));
  const baseAttrs = `id="vk-sec-khas" class="vk-showcase-sig" data-vk-showcase-signature="${escapeHtml(kit.slug)}" data-signature-blocks="${blockAttr}"`;
  const renderer = SIGNATURE_BLOCK_RENDERERS[kit.slug];
  return renderer ? renderer(kit, baseAttrs) : renderDefaultSignatureBlock(kit, baseAttrs);
}

export function renderStyleShowcaseBody(p: ShowcaseRenderParams): string {
  const styleDef = resolveDesignUiStyleBySlug(p.slug);
  const kit = resolveStyleKit(styleDef.slug);
  const charts = buildChartSnippets(kit.slug);
  const isMobile = p.platform === "mobile";

  const textSurfaceContrast = formatContrastReadout(
    p.tokens.color.text,
    p.tokens.color.surface,
  );
  const primaryContrast = formatContrastReadout(
    p.tokens.color.primaryContrast,
    p.tokens.color.primary,
  );
  const mutedBgContrast = formatContrastReadout(
    p.tokens.color.muted,
    p.tokens.color.bg,
  );
  const secondaryChipContrast = formatContrastReadout(
    p.tokens.color.text,
    p.tokens.color.surfaceAlt,
  );

  const iconTiles = ICON_NAMES.map((name) => {
    const svg = renderIconWithDna(name, kit.dna.icon, 20);
    return `<div class="vk-showcase-icon-tile">${svg}<span>${escapeHtml(name)}</span></div>`;
  }).join("\n");

  const secIdentitas = `<section id="vk-sec-identitas" class="vk-showcase-sec" aria-labelledby="vk-title-identitas">
  <header class="vk-showcase-hero-head">
    <div style="display:flex;flex-direction:column;gap:var(--vk-space-1, 4px);">
      <p class="vk-showcase-muted">Lembar spesimen · Gaya #${String(styleDef.number).padStart(2, "0")} · ${escapeHtml(styleDef.category)}</p>
      <h1 id="vk-title-identitas" class="vk-showcase-h1">${escapeHtml(styleDef.name)}</h1>
    </div>
    <div class="vk-showcase-row" style="gap:var(--vk-space-2, 8px);">
      <span class="vk-badge">Energi ${kit.dials.energy}/3</span>
      <span class="vk-badge">Ritme ${kit.dials.rhythm}/3</span>
      <span class="vk-badge">Gerak ${kit.dials.motion}/3</span>
      <span class="vk-badge">Ikon: ${escapeHtml(kit.iconDialect)}</span>
      <span class="vk-badge">Radius: ${escapeHtml(kit.dna.shape.family)}</span>
    </div>
  </header>
  <h2 class="vk-showcase-h2">Ringkasan gaya</h2>
  <p style="margin:0;line-height:${kit.dna.typography.bodyLeading};max-width:68ch;">${escapeHtml(styleDef.summary)}</p>
  ${renderSignatureBlock(kit)}
</section>`;

  const secTipografi = `<section id="vk-sec-tipografi" class="vk-showcase-sec" aria-labelledby="vk-title-tipografi">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-tipografi" class="vk-showcase-h2">Tipografi</h2>
    <span class="vk-showcase-muted">Font mengikuti fondasi aktif</span>
  </div>
  <div class="vk-card vk-showcase-stack">
    <div>
      <span class="vk-showcase-muted">Display (<code data-vk-token-readout="font-display">${escapeHtml(p.tokens.font.display)}</code>)</span>
      <p style="margin:var(--vk-space-1, 4px) 0 0 0;font-family:var(--vk-font-display);font-size:var(--vk-text-2xl);line-height:1.15;font-weight:700;">Ringkasan Operasional Harian</p>
    </div>
    <div>
      <span class="vk-showcase-muted">Subjudul dan isi (<code data-vk-token-readout="font-body">${escapeHtml(p.tokens.font.body)}</code>)</span>
      <h3 class="vk-showcase-h3" style="margin-top:var(--vk-space-1, 4px);">Daftar persetujuan dokumen proyek</h3>
      <p style="margin:0;font-family:var(--vk-font-body);font-size:var(--vk-text-sm);line-height:1.6;">Setiap komponen memakai ukuran minimal 12px untuk label dan 14px untuk paragraf agar mudah dipindai di desktop maupun ponsel.</p>
    </div>
    <div>
      <span class="vk-showcase-muted">Monospace (<code data-vk-token-readout="font-mono">${escapeHtml(p.tokens.font.mono)}</code>)</span>
      <p class="vk-showcase-mono" style="margin:var(--vk-space-1, 4px) 0 0 0;">INV-2026-0418 · Rp 485.000 · 14:20 WIB</p>
    </div>
  </div>
</section>`;

  const secWarna = `<section id="vk-sec-warna" class="vk-showcase-sec" aria-labelledby="vk-title-warna">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-warna" class="vk-showcase-h2">Warna dan Kontras</h2>
    <span class="vk-showcase-muted">Dihitung langsung dari token fondasi</span>
  </div>
  <div class="vk-showcase-grid">
    <div class="vk-showcase-swatch">
      <div class="vk-showcase-swatch-bar" style="background-color:var(--vk-color-primary);color:var(--vk-color-primary-contrast);">
        <span>Primary</span>
      </div>
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <code class="vk-showcase-mono" data-vk-token-readout="color-primary">${escapeHtml(p.tokens.color.primary)}</code>
        <span class="vk-showcase-muted" data-vk-token-readout="contrast-primary">${escapeHtml(primaryContrast)}</span>
      </div>
    </div>
    <div class="vk-showcase-swatch">
      <div class="vk-showcase-swatch-bar" style="background-color:var(--vk-color-surface);color:var(--vk-color-text);">
        <span>Teks / Surface</span>
      </div>
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <code class="vk-showcase-mono" data-vk-token-readout="color-text">${escapeHtml(p.tokens.color.text)}</code>
        <span class="vk-showcase-muted" data-vk-token-readout="contrast-text">${escapeHtml(textSurfaceContrast)}</span>
      </div>
    </div>
    <div class="vk-showcase-swatch">
      <div class="vk-showcase-swatch-bar" style="background-color:var(--vk-color-surface-alt);color:var(--vk-color-text);">
        <span>Chip / Surface Alt</span>
      </div>
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <code class="vk-showcase-mono" data-vk-token-readout="color-surface-alt">${escapeHtml(p.tokens.color.surfaceAlt)}</code>
        <span class="vk-showcase-muted" data-vk-token-readout="contrast-chip">${escapeHtml(secondaryChipContrast)}</span>
      </div>
    </div>
    <div class="vk-showcase-swatch">
      <div class="vk-showcase-swatch-bar" style="background-color:var(--vk-color-bg);color:var(--vk-color-muted);">
        <span>Muted / Latar</span>
      </div>
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <code class="vk-showcase-mono" data-vk-token-readout="color-muted">${escapeHtml(p.tokens.color.muted)}</code>
        <span class="vk-showcase-muted" data-vk-token-readout="contrast-muted">${escapeHtml(mutedBgContrast)}</span>
      </div>
    </div>
  </div>
</section>`;

  const secTombol = `<section id="vk-sec-tombol" class="vk-showcase-sec" aria-labelledby="vk-title-tombol">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-tombol" class="vk-showcase-h2">Tombol</h2>
    <span class="vk-showcase-muted">Kontrol tombol semantik asli</span>
  </div>
  <div class="vk-card vk-showcase-stack">
    <div class="vk-showcase-row">
      <button type="button" class="vk-btn vk-btn--primary">Simpan perubahan</button>
      <button type="button" class="vk-btn vk-btn--secondary">Pratinjau draf</button>
      <button type="button" class="vk-btn vk-btn--ghost">Batalkan</button>
      <button type="button" class="vk-btn vk-btn--danger">Hapus berkas</button>
      <button type="button" class="vk-btn vk-btn--primary vk-btn--loading">Menyimpan</button>
      <button type="button" class="vk-btn vk-btn--secondary" disabled>Terkunci</button>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--icon" aria-label="Pengaturan">${renderIconWithDna("pengaturan", kit.dna.icon, 18)}</button>
    </div>
    <div class="vk-showcase-row">
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Ukuran kecil</button>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--md">Ukuran sedang</button>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--lg">Ukuran besar</button>
      <a href="#vk-sec-tabel" class="vk-btn vk-btn--ghost">Tautan aksi</a>
    </div>
  </div>
</section>`;

  const renderDropdownChevron = (): string => {
    const iconDna = kit.dna.icon;
    if (iconDna.dialect === "pixel") {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="2" y="4" width="2" height="2"/><rect x="4" y="6" width="4" height="2"/><rect x="8" y="4" width="2" height="2"/></svg>`;
    }
    if (iconDna.fillMode === "solid") {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="currentColor" stroke="none" aria-hidden="true"><path d="M6.5 9l5.5 6 5.5-6z"/></svg>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="${iconDna.strokeWidth}" stroke-linecap="${iconDna.cap}" stroke-linejoin="${iconDna.join}" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;
  };
  const dropdownChevronSvg = renderDropdownChevron();

  const secForm = `<section id="vk-sec-form" class="vk-showcase-sec" aria-labelledby="vk-title-form">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-form" class="vk-showcase-h2">Form</h2>
    <span class="vk-showcase-muted">Setiap kontrol terhubung ke label eksplisit</span>
  </div>
  <form class="vk-card vk-showcase-stack">
    <div class="vk-showcase-grid">
      <div class="vk-field">
        <label for="vk-f-nama">Nama lengkap</label>
        <input id="vk-f-nama" name="nama" class="vk-input" type="text" placeholder="Nama lengkap">
      </div>
      <div class="vk-field">
        <label for="vk-f-email">Alamat surel</label>
        <input id="vk-f-email" name="email" class="vk-input" type="email" placeholder="nama@domain.id">
        <span class="vk-field-help">Dipakai untuk notifikasi persetujuan.</span>
      </div>
      <div class="vk-field">
        <label for="vk-f-kode">Kode cabang</label>
        <input id="vk-f-kode" name="kode" class="vk-input vk-input--error" type="text" value="CBG-00" aria-invalid="true" aria-describedby="vk-f-kode-err">
        <span id="vk-f-kode-err" class="vk-field-error">Kode cabang minimal berisi empat angka.</span>
      </div>
      <div class="vk-field">
        <label for="vk-f-arsip">ID arsip</label>
        <input id="vk-f-arsip" name="arsip" class="vk-input" type="text" value="ARS-2026-09" disabled>
      </div>
    </div>
    <div class="vk-showcase-grid">
      <div class="vk-field">
        <span id="vk-f-peran-label" class="vk-field-label">Peran anggota</span>
        <details id="vk-f-peran" class="vk-dropdown" data-value="editor">
          <summary class="vk-dropdown-trigger" aria-haspopup="listbox" aria-labelledby="vk-f-peran-label">
            <span class="vk-dropdown-value">Penyunting</span>
            <span class="vk-dropdown-chevron" aria-hidden="true">${dropdownChevronSvg}</span>
          </summary>
          <div class="vk-dropdown-menu" role="listbox" aria-labelledby="vk-f-peran-label">
            <button type="button" class="vk-dropdown-option" role="option" aria-selected="true" data-value="editor"><span class="vk-dropdown-option-label">Penyunting</span><span class="vk-dropdown-mark" aria-hidden="true"></span></button>
            <button type="button" class="vk-dropdown-option" role="option" aria-selected="false" data-value="reviewer"><span class="vk-dropdown-option-label">Peninjau</span><span class="vk-dropdown-mark" aria-hidden="true"></span></button>
            <button type="button" class="vk-dropdown-option" role="option" aria-selected="false" data-value="admin"><span class="vk-dropdown-option-label">Pengelola ruang</span><span class="vk-dropdown-mark" aria-hidden="true"></span></button>
          </div>
        </details>
      </div>
      <div class="vk-field">
        <label for="vk-f-range">Batas ukuran unggahan (MB)</label>
        <input id="vk-f-range" name="batas_mb" class="vk-range" type="range" min="1" max="20" step="1" value="8">
      </div>
    </div>
    <div class="vk-field">
      <label for="vk-f-catatan">Catatan revisi</label>
      <textarea id="vk-f-catatan" name="catatan" class="vk-textarea" rows="2" placeholder="Tuliskan ringkasan perubahan tata letak"></textarea>
    </div>
    <div class="vk-showcase-row">
      <div class="vk-showcase-row">
        <input id="vk-f-check" class="vk-check" type="checkbox" checked>
        <label for="vk-f-check">Kirim salinan laporan harian</label>
      </div>
      <div class="vk-showcase-row">
        <input id="vk-f-rad-a" class="vk-radio" type="radio" name="vk-jadwal" checked>
        <label for="vk-f-rad-a">Otomatis</label>
        <input id="vk-f-rad-b" class="vk-radio" type="radio" name="vk-jadwal">
        <label for="vk-f-rad-b">Manual</label>
      </div>
      <div class="vk-showcase-row">
        <input id="vk-f-switch" class="vk-switch" type="checkbox" role="switch" checked>
        <label for="vk-f-switch">Aktifkan pengingat tenggat</label>
      </div>
    </div>
    <div class="vk-showcase-row">
      <button type="submit" class="vk-btn vk-btn--primary">Kirim formulir</button>
    </div>
  </form>
</section>`;

  const secKartu = `<section id="vk-sec-kartu" class="vk-showcase-sec" aria-labelledby="vk-title-kartu">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-kartu" class="vk-showcase-h2">Kartu</h2>
    <span class="vk-showcase-muted">Standar, datar, dan terangkat</span>
  </div>
  <div class="vk-showcase-grid">
    <article class="vk-card vk-showcase-stack">
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <h3 class="vk-showcase-h3" style="margin:0;">Ringkasan kasir</h3>
        <span class="vk-badge">Aktif</span>
      </div>
      <p style="margin:0;">Shift pagi mencatat transaksi sesuai jadwal dengan saldo awal terverifikasi.</p>
      <div><button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Buka rincian</button></div>
    </article>
    <article class="vk-card vk-card--flat vk-showcase-stack">
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <h3 class="vk-showcase-h3" style="margin:0;">Catatan persediaan</h3>
        <span class="vk-badge">Draf</span>
      </div>
      <p style="margin:0;">Dua item bahan baku perlu pemesanan ulang sebelum akhir pekan ini.</p>
      <div><button type="button" class="vk-btn vk-btn--ghost vk-btn--sm">Periksa stok</button></div>
    </article>
    <article class="vk-card vk-card--raised vk-showcase-stack">
      <div class="vk-showcase-row" style="justify-content:space-between;">
        <h3 class="vk-showcase-h3" style="margin:0;">Tinjauan jadwal</h3>
        <span class="vk-badge">Prioritas</span>
      </div>
      <p style="margin:0;">Tiga antrean persetujuan menunggu konfirmasi sebelum pukul 17.00 WIB.</p>
      <div><button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Periksa antrean</button></div>
    </article>
  </div>
</section>`;

  const secNavigasi = `<section id="vk-sec-navigasi" class="vk-showcase-sec" aria-labelledby="vk-title-navigasi">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-navigasi" class="vk-showcase-h2">Navigasi</h2>
    <span class="vk-showcase-muted">Tab radio CSS dan akordeon tanpa JavaScript</span>
  </div>
  <div class="vk-card vk-showcase-stack">
    <nav class="vk-breadcrumb" aria-label="Jejak lokasi">
      <a href="#vk-sec-identitas">Beranda</a>
      <span>/</span>
      <a href="#vk-sec-kartu">Ruang kerja</a>
      <span>/</span>
      <span aria-current="page">Spesimen gaya</span>
    </nav>
    <nav class="vk-nav" aria-label="Menu utama contoh">
      <a href="#vk-sec-identitas" aria-current="page">Ringkasan</a>
      <a href="#vk-sec-tombol">Komponen</a>
      <a href="#vk-sec-grafik">Laporan</a>
      <a href="#vk-sec-tabel">Riwayat</a>
    </nav>
    <div class="vk-showcase-grid">
      <aside class="vk-sidebar" aria-label="Menu samping contoh" style="border:1px solid var(--vk-color-border);border-radius:var(--vk-radius-sm);">
        <a href="#vk-sec-identitas" aria-current="page">${renderIconWithDna("rumah", kit.dna.icon, 16)}<span>Beranda</span></a>
        <a href="#vk-sec-grafik">${renderIconWithDna("grafik", kit.dna.icon, 16)}<span>Analitik</span></a>
        <a href="#vk-sec-form">${renderIconWithDna("pengaturan", kit.dna.icon, 16)}<span>Pengaturan</span></a>
      </aside>
      <div class="vk-showcase-stack">
        <div class="vk-tabs" role="region" aria-label="Panel tab contoh">
          <input class="vk-tab-input" type="radio" name="vk-showcase-tab" id="vk-tab-ringkas" checked>
          <label class="vk-tab-label" for="vk-tab-ringkas">Ringkasan</label>
          <input class="vk-tab-input" type="radio" name="vk-showcase-tab" id="vk-tab-aturan">
          <label class="vk-tab-label" for="vk-tab-aturan">Aturan</label>
          <input class="vk-tab-input" type="radio" name="vk-showcase-tab" id="vk-tab-riwayat">
          <label class="vk-tab-label" for="vk-tab-riwayat">Riwayat</label>
          <div class="vk-tab-panel">Panel ringkasan menampilkan status draf aktif dan tautan komponen utama.</div>
          <div class="vk-tab-panel">Panel aturan merangkum rasio kontras, dialek ikon, dan profil durasi gerak.</div>
          <div class="vk-tab-panel">Panel riwayat mencatat revisi tata letak yang sudah disimpan pada sesi ini.</div>
        </div>
        <details class="vk-accordion">
          <summary>Bagaimana cara memakai kelas Style Kit di halaman baru?</summary>
          <div>Gunakan kelas berawalan vk-* langsung pada elemen semantik seperti button, nav, details, dan table.</div>
        </details>
      </div>
    </div>
    <nav class="vk-pagination" aria-label="Navigasi halaman">
      <a href="#vk-sec-navigasi" aria-label="Halaman sebelumnya">&lt;</a>
      <a href="#vk-sec-navigasi" aria-current="page">1</a>
      <a href="#vk-sec-navigasi">2</a>
      <a href="#vk-sec-navigasi">3</a>
      <a href="#vk-sec-navigasi" aria-label="Halaman berikutnya">&gt;</a>
    </nav>
  </div>
</section>`;

  const secIkon = `<section id="vk-sec-ikon" class="vk-showcase-sec" aria-labelledby="vk-title-ikon">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-ikon" class="vk-showcase-h2">Ikon</h2>
    <span class="vk-showcase-muted">24 glif · Dialek ${escapeHtml(kit.iconDialect)}</span>
  </div>
  <div class="vk-showcase-icon-grid">
    ${iconTiles}
  </div>
</section>`;

  const secGrafik = `<section id="vk-sec-grafik" class="vk-showcase-sec" aria-labelledby="vk-title-grafik">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-grafik" class="vk-showcase-h2">Grafik</h2>
    <span class="vk-showcase-muted">Lima visualisasi data contoh dengan segmen kontras >= 3:1</span>
  </div>
  <div class="vk-showcase-grid">
    ${charts.bar}
    ${charts.line}
    ${charts.donut}
    ${charts.spark}
    ${charts.progress}
  </div>
</section>`;

  const secUmpanBalik = `<section id="vk-sec-umpan-balik" class="vk-showcase-sec" aria-labelledby="vk-title-umpan-balik">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-umpan-balik" class="vk-showcase-h2">Umpan Balik</h2>
    <span class="vk-showcase-muted">Alert, badge, chip, tooltip, toast, dan dialog</span>
  </div>
  <div class="vk-showcase-grid">
    <div class="vk-alert vk-alert--info" role="status">${renderIconWithDna("info", kit.dna.icon, 18)}<span>Informasi: Pengaturan font mengikuti fondasi aktif.</span></div>
    <div class="vk-alert vk-alert--success" role="status">${renderIconWithDna("centang", kit.dna.icon, 18)}<span>Berhasil: Perubahan skema token sudah diverifikasi.</span></div>
    <div class="vk-alert vk-alert--warning" role="status">${renderIconWithDna("jam", kit.dna.icon, 18)}<span>Perhatian: Dua halaman masih menunggu tinjauan akhir.</span></div>
    <div class="vk-alert vk-alert--danger" role="alert">${renderIconWithDna("tutup", kit.dna.icon, 18)}<span>Gagal: Batas ukuran berkas melebihi 200 KB.</span></div>
  </div>
  <div class="vk-card vk-showcase-stack">
    <div class="vk-showcase-row">
      <span class="vk-badge">Terverifikasi</span>
      <span class="vk-badge">Revisi terbuka</span>
      <button type="button" class="vk-chip" data-active="true">Semua modul</button>
      <button type="button" class="vk-chip">Menunggu tinjauan</button>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm vk-tooltip" data-tooltip="Tekan atau arahkan kursor untuk petunjuk singkat">Lihat tooltip</button>
    </div>
    <div class="vk-showcase-grid">
      <div class="vk-toast" role="status">
        <span>Draf spesimen tersimpan ke riwayat versi.</span>
        <button type="button" class="vk-btn vk-btn--ghost vk-btn--sm">Tutup</button>
      </div>
      <div class="vk-dialog-preview" role="group" aria-label="Contoh dialog konfirmasi">
        <h3 class="vk-showcase-h3" style="margin:0;">Arsipkan catatan proyek?</h3>
        <p style="margin:0;">Catatan yang diarsipkan tetap dapat dipulihkan dari daftar riwayat kapan saja.</p>
        <div class="vk-showcase-row">
          <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Batal</button>
          <button type="button" class="vk-btn vk-btn--danger vk-btn--sm">Arsipkan</button>
        </div>
      </div>
    </div>
  </div>
</section>`;

  const secState = `<section id="vk-sec-state" class="vk-showcase-sec" aria-labelledby="vk-title-state">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-state" class="vk-showcase-h2">State Sistem</h2>
    <span class="vk-showcase-muted">Kosong, memuat, gagal, dan berhasil</span>
  </div>
  <div class="vk-showcase-grid">
    <div class="vk-state" data-state="empty">
      ${renderIconWithDna("folder", kit.dna.icon, 24)}
      <h3 class="vk-showcase-h3" style="margin:0;">Belum ada berkas tersimpan</h3>
      <p class="vk-showcase-muted">Unggah spesifikasi awal atau buat draf halaman pertama untuk memulai peninjauan.</p>
      <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Tambah berkas</button>
    </div>
    <div class="vk-state" data-state="loading">
      <span class="vk-spinner" role="status" aria-label="Memuat data contoh"></span>
      <h3 class="vk-showcase-h3" style="margin:0;">Memuat ringkasan proyek</h3>
      <p class="vk-showcase-muted">Mengambil daftar komponen terbaru dari ruang kerja aktif.</p>
    </div>
    <div class="vk-state" data-state="error">
      ${renderIconWithDna("tutup", kit.dna.icon, 24)}
      <h3 class="vk-showcase-h3" style="margin:0;">Gagal menyimpan perubahan</h3>
      <p class="vk-showcase-muted">Koneksi terputus sebelum berkas terkirim. Periksa jaringan lalu kirim ulang.</p>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Kirim ulang</button>
    </div>
    <div class="vk-state" data-state="success">
      ${renderIconWithDna("centang", kit.dna.icon, 24)}
      <h3 class="vk-showcase-h3" style="margin:0;">Berkas berhasil diperbarui</h3>
      <p class="vk-showcase-muted">Seluruh komponen siap ditinjau sebelum diteruskan ke daftar tugas.</p>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Lihat ringkasan</button>
    </div>
  </div>
</section>`;

  const secGerak = `<section id="vk-sec-gerak" class="vk-showcase-sec" aria-labelledby="vk-title-gerak">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-gerak" class="vk-showcase-h2">Gerak</h2>
    <span class="vk-showcase-muted">Masuk: ${escapeHtml(kit.motion.enter)} · Cepat ${kit.motion.fastMs}ms · Dasar ${kit.motion.baseMs}ms · Lambat ${kit.motion.slowMs}ms</span>
  </div>
  <div class="vk-showcase-grid">
    <div class="vk-card vk-enter" style="--i:0;">
      <h3 class="vk-showcase-h3">Tahap masuk 01</h3>
      <p class="vk-showcase-muted">Durasi mengikuti kurva ${escapeHtml(kit.motion.ease)} dan berhenti otomatis pada prefers-reduced-motion.</p>
    </div>
    <div class="vk-card vk-enter" style="--i:1;">
      <h3 class="vk-showcase-h3">Tahap masuk 02</h3>
      <p class="vk-showcase-muted">Jeda berurutan memakai variabel --i tanpa animasi berulang terus-menerus.</p>
    </div>
    <div class="vk-card vk-enter" style="--i:2;">
      <h3 class="vk-showcase-h3">Umpan balik tekan</h3>
      <div style="margin-top:var(--vk-space-2, 8px);">
        <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Uji hover dan tekan</button>
      </div>
    </div>
  </div>
</section>`;

  const secTabel = `<section id="vk-sec-tabel" class="vk-showcase-sec" aria-labelledby="vk-title-tabel">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-tabel" class="vk-showcase-h2">Tabel Keputusan</h2>
    <span class="vk-showcase-muted">Kolom berorientasi keputusan dengan gulir horizontal aman</span>
  </div>
  <div class="vk-table-wrap">
    <table class="vk-table">
      <thead>
        <tr>
          <th scope="col">Modul</th>
          <th scope="col">Dampak keterlambatan</th>
          <th scope="col">Batas tinjauan</th>
          <th scope="col">Penanggung jawab</th>
          <th scope="col">Tindakan</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Validasi tarif pajak</td>
          <td>Faktur penjualan tertahan</td>
          <td class="vk-showcase-mono">Hari ini, 16:00</td>
          <td>Raka Pratama</td>
          <td><button type="button" class="vk-btn vk-btn--ghost vk-btn--sm">Tinjau</button></td>
        </tr>
        <tr>
          <td>Ekspor buku kas harian</td>
          <td>Rekonsiliasi cabang tertunda</td>
          <td class="vk-showcase-mono">Besok, 10:00</td>
          <td>Sinta Dewi</td>
          <td><button type="button" class="vk-btn vk-btn--ghost vk-btn--sm">Setujui</button></td>
        </tr>
        <tr>
          <td>Hak akses kasir cabang</td>
          <td>Perlu verifikasi akun baru</td>
          <td class="vk-showcase-mono">Jumat, 14:00</td>
          <td>Bagas Wijaya</td>
          <td><button type="button" class="vk-btn vk-btn--ghost vk-btn--sm">Periksa</button></td>
        </tr>
      </tbody>
    </table>
  </div>
</section>`;

  const secCrud = `<section id="vk-sec-crud" class="vk-showcase-sec" aria-labelledby="vk-title-crud">
  <div class="vk-showcase-sec-head">
    <h2 id="vk-title-crud" class="vk-showcase-h2">Modal dan Form CRUD</h2>
    <span class="vk-showcase-muted">Dialog :target selaras gaya (bottom sheet di mobile, tekan Esc untuk tutup)</span>
  </div>
  <div class="vk-card vk-stack">
    <div class="vk-split">
      <div>
        <h3 class="vk-showcase-h3" style="margin:0;">Uji dialog tambah, ubah, dan hapus data</h3>
        <p class="vk-showcase-muted" style="margin-top:var(--vk-space-1, 4px);">Maksimal lima field di dalam modal; formulir panjang tetap memakai halaman penuh.</p>
      </div>
      <div class="vk-cluster">
        <a href="#vk-modal-tambah" class="vk-btn vk-btn--primary vk-btn--sm">${renderIconWithDna("tambah", kit.dna.icon, 16)}<span>Tambah pelanggan</span></a>
        <a href="#vk-modal-hapus" class="vk-btn vk-btn--danger vk-btn--sm">${renderIconWithDna("hapus", kit.dna.icon, 16)}<span>Hapus pelanggan</span></a>
      </div>
    </div>
    <div class="vk-grid">
      <div class="vk-stat">
        <span class="vk-showcase-muted">Pelanggan aktif (contoh)</span>
        <strong>48</strong>
        <span class="vk-showcase-muted">Siap dikelola lewat modal cepat</span>
      </div>
      <div class="vk-stat">
        <span class="vk-showcase-muted">Varian modal gaya</span>
        <strong>${escapeHtml(kit.dna.composition.modalVariant)}</strong>
        <span class="vk-showcase-muted">Radius modal: ${escapeHtml(kit.dna.shape.modal)}</span>
      </div>
    </div>
  </div>
  <div id="vk-modal-tambah" class="vk-modal" role="dialog" aria-modal="true" aria-labelledby="vk-modal-tambah-judul">
    <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup dialog tambah pelanggan"></a>
    <div class="vk-modal-panel">
      <div class="vk-modal-head">
        <h3 id="vk-modal-tambah-judul">Tambah pelanggan</h3>
        <a href="#vk-close" class="vk-btn vk-btn--ghost vk-btn--icon" aria-label="Tutup">${renderIconWithDna("tutup", kit.dna.icon, 16)}</a>
      </div>
      <form class="vk-modal-body">
        <div class="vk-form-grid">
          <div class="vk-field">
            <label for="vk-crud-nama">Nama pelanggan</label>
            <input id="vk-crud-nama" class="vk-input" type="text" placeholder="Contoh: Toko Sumber Makmur" required>
          </div>
          <div class="vk-field">
            <label for="vk-crud-wa">Nomor WhatsApp</label>
            <input id="vk-crud-wa" class="vk-input" type="tel" placeholder="081234567890" required>
          </div>
          <div class="vk-field">
            <span id="vk-crud-kat-label" class="vk-field-label">Kategori</span>
            <details id="vk-crud-kat" class="vk-dropdown" data-value="grosir">
              <summary class="vk-dropdown-trigger" aria-haspopup="listbox" aria-labelledby="vk-crud-kat-label">
                <span class="vk-dropdown-value">Grosir</span>
                <span class="vk-dropdown-chevron" aria-hidden="true">${dropdownChevronSvg}</span>
              </summary>
              <div class="vk-dropdown-menu" role="listbox" aria-labelledby="vk-crud-kat-label">
                <button type="button" class="vk-dropdown-option" role="option" aria-selected="true" data-value="grosir"><span class="vk-dropdown-option-label">Grosir</span><span class="vk-dropdown-mark" aria-hidden="true"></span></button>
                <button type="button" class="vk-dropdown-option" role="option" aria-selected="false" data-value="eceran"><span class="vk-dropdown-option-label">Eceran</span><span class="vk-dropdown-mark" aria-hidden="true"></span></button>
                <button type="button" class="vk-dropdown-option" role="option" aria-selected="false" data-value="distributor"><span class="vk-dropdown-option-label">Distributor</span><span class="vk-dropdown-mark" aria-hidden="true"></span></button>
              </div>
            </details>
          </div>
          <div class="vk-field">
            <label for="vk-crud-batas">Batas kredit (Rp)</label>
            <input id="vk-crud-batas" class="vk-input" type="number" value="2500000">
          </div>
        </div>
        <div class="vk-modal-foot">
          <a href="#vk-close" class="vk-btn vk-btn--secondary vk-btn--sm">Batal</a>
          <button type="submit" class="vk-btn vk-btn--primary vk-btn--sm">Simpan pelanggan</button>
        </div>
      </form>
    </div>
  </div>
  <div id="vk-modal-hapus" class="vk-modal vk-confirm" role="dialog" aria-modal="true" aria-labelledby="vk-modal-hapus-judul">
    <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup konfirmasi hapus"></a>
    <div class="vk-modal-panel">
      <div class="vk-modal-head">
        <h3 id="vk-modal-hapus-judul">Hapus Toko Sumber Makmur?</h3>
        <a href="#vk-close" class="vk-btn vk-btn--ghost vk-btn--icon" aria-label="Tutup">${renderIconWithDna("tutup", kit.dna.icon, 16)}</a>
      </div>
      <div class="vk-modal-body">
        <p style="margin:0;line-height:1.55;">Pelanggan akan dihapus dari daftar aktif. Riwayat transaksi sebelumnya tetap tersimpan pada arsip laporan.</p>
      </div>
      <div class="vk-modal-foot">
        <a href="#vk-close" class="vk-btn vk-btn--secondary vk-btn--sm">Batal</a>
        <a href="#vk-close" class="vk-btn vk-btn--danger vk-btn--sm">Hapus pelanggan</a>
      </div>
    </div>
  </div>
</section>`;

  const rootClass = isMobile ? "vk-screen vk-showcase vk-mobile" : "vk-screen vk-showcase";

  return `<style>${SHOWCASE_LAYOUT_CSS}</style>
<main class="${rootClass}">
  ${secIdentitas}
  ${secTipografi}
  ${secWarna}
  ${secTombol}
  ${secForm}
  ${secKartu}
  ${secNavigasi}
  ${secIkon}
  ${secGrafik}
  ${secUmpanBalik}
  ${secState}
  ${secGerak}
  ${secTabel}
  ${secCrud}
</main>`;
}

export function renderStyleShowcaseDocument(
  p: ShowcaseDocumentParams,
): { html: string; nonce: string } {
  const styleDef = resolveDesignUiStyleBySlug(p.slug);
  const body = renderStyleShowcaseBody({
    slug: styleDef.slug,
    tokens: p.tokens,
    platform: p.platform,
    effectLevel: p.effectLevel,
    language: p.language,
  });

  const rendered = renderFrameHtml({
    sanitizedHtml: body,
    tokens: p.tokens,
    platform: p.platform,
    uiStyle: styleDef.slug,
    effectLevel: p.effectLevel,
    language: p.language,
    includeInspector: false,
    motionRuntimeCode: p.interactive ? p.motionRuntimeCode : null,
    nonce: p.nonce,
  });

  if (!p.interactive) {
    return rendered;
  }

  const interactiveHtml = rendered.html
    .replace("script-src 'none'", `script-src 'nonce-${rendered.nonce}'`)
    .replace(
      "</body>",
      `<script nonce="${rendered.nonce}" id="vk-showcase-bridge">${SHOWCASE_BRIDGE_SCRIPT}</script>\n</body>`,
    );

  return {
    html: interactiveHtml,
    nonce: rendered.nonce,
  };
}
