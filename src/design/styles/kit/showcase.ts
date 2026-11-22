import { contrastRatio, isValidHexColor } from "@/design/contrast";
import type { DesignTokens } from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import {
  resolveDesignUiStyleBySlug,
  type DesignUiStyleSlug,
} from "@/design/styles/catalog";
import { buildChartSnippets } from "@/design/styles/kit/charts";
import { ICON_NAMES, renderIcon } from "@/design/styles/kit/icons";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { StyleKitSpec } from "@/design/styles/kit/types";
import type { DesignPlatform } from "@/lib/schemas/design";

export interface ShowcaseRenderParams {
  slug: string;
  tokens: DesignTokens;
  platform: DesignPlatform;
  language?: string;
}

export interface ShowcaseDocumentParams extends ShowcaseRenderParams {
  interactive?: boolean;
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

  window.addEventListener('message', function(ev) {
    if (ev.source !== window.parent) return;
    var data = ev.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'vk-scroll-to' && typeof data.sectionId === 'string') {
      var cleanId = data.sectionId.replace(/[^a-z0-9-]/gi, '');
      if (!cleanId) return;
      var target = document.getElementById('vk-sec-' + cleanId);
      if (target && typeof target.scrollIntoView === 'function') {
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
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
})();`;

const SHOWCASE_LAYOUT_CSS = `
:where(.vk-showcase) {
  max-width: 960px;
  margin: 0 auto;
  padding: var(--vk-space-5, 24px) var(--vk-space-4, 16px) var(--vk-space-7, 48px);
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-6, 32px);
}
:where(.vk-showcase.vk-mobile, .vk-mobile .vk-showcase) {
  max-width: 100%;
  padding: var(--vk-space-4, 16px) var(--vk-space-3, 12px) var(--vk-space-6, 32px);
  gap: var(--vk-space-5, 24px);
}
:where(.vk-showcase-sec) {
  display: flex;
  flex-direction: column;
  gap: var(--vk-space-3, 12px);
  scroll-margin-top: var(--vk-space-4, 16px);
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
:where(.vk-showcase .vk-btn:hover:not(:disabled):not([aria-disabled="true"])) {
  transform: var(--vk-btn-hover-transform);
  box-shadow: var(--vk-btn-shadow-hover);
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
@media (prefers-reduced-motion: reduce) {
  :where(.vk-showcase .vk-btn, .vk-showcase .vk-enter) {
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
    const svg = renderIcon(name, kit.iconDialect, 20);
    return `<div class="vk-showcase-icon-tile">${svg}<span>${escapeHtml(name)}</span></div>`;
  }).join("\n");

  const secIdentitas = `<section id="vk-sec-identitas" class="vk-showcase-sec" aria-labelledby="vk-title-identitas">
  <header class="vk-showcase-sec-head">
    <div>
      <p class="vk-showcase-muted">Lembar spesimen · Gaya #${String(styleDef.number).padStart(2, "0")} · ${escapeHtml(styleDef.category)}</p>
      <h1 id="vk-title-identitas" class="vk-showcase-h1">${escapeHtml(styleDef.name)}</h1>
    </div>
    <div class="vk-showcase-row">
      <span class="vk-badge">Energi ${kit.dials.energy}/3</span>
      <span class="vk-badge">Ritme ${kit.dials.rhythm}/3</span>
      <span class="vk-badge">Gerak ${kit.dials.motion}/3</span>
      <span class="vk-badge">Ikon: ${escapeHtml(kit.iconDialect)}</span>
    </div>
  </header>
  <h2 class="vk-showcase-h2">Ringkasan gaya</h2>
  <p style="margin:0;line-height:1.55;">${escapeHtml(styleDef.summary)}</p>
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
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--icon" aria-label="Pengaturan">${renderIcon("pengaturan", kit.iconDialect, 18)}</button>
    </div>
    <div class="vk-showcase-row">
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Ukuran kecil</button>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--md">Ukuran sedang</button>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--lg">Ukuran besar</button>
      <a href="#vk-sec-tabel" class="vk-btn vk-btn--ghost" data-vk-target="tabel">Lihat tabel</a>
    </div>
  </div>
</section>`;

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
        <label for="vk-f-peran">Peran anggota</label>
        <select id="vk-f-peran" name="peran" class="vk-select">
          <option value="editor" selected>Penyunting</option>
          <option value="reviewer">Peninjau</option>
        </select>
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
        <a href="#vk-sec-identitas" aria-current="page">${renderIcon("rumah", kit.iconDialect, 16)}<span>Beranda</span></a>
        <a href="#vk-sec-grafik">${renderIcon("grafik", kit.iconDialect, 16)}<span>Analitik</span></a>
        <a href="#vk-sec-form">${renderIcon("pengaturan", kit.iconDialect, 16)}<span>Pengaturan</span></a>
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
    <div class="vk-alert vk-alert--info" role="status">${renderIcon("info", kit.iconDialect, 18)}<span>Informasi: Pengaturan font mengikuti fondasi aktif.</span></div>
    <div class="vk-alert vk-alert--success" role="status">${renderIcon("centang", kit.iconDialect, 18)}<span>Berhasil: Perubahan skema token sudah diverifikasi.</span></div>
    <div class="vk-alert vk-alert--warning" role="status">${renderIcon("jam", kit.iconDialect, 18)}<span>Perhatian: Dua halaman masih menunggu tinjauan akhir.</span></div>
    <div class="vk-alert vk-alert--danger" role="alert">${renderIcon("tutup", kit.iconDialect, 18)}<span>Gagal: Batas ukuran berkas melebihi 200 KB.</span></div>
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
      ${renderIcon("folder", kit.iconDialect, 24)}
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
      ${renderIcon("tutup", kit.iconDialect, 24)}
      <h3 class="vk-showcase-h3" style="margin:0;">Gagal menyimpan perubahan</h3>
      <p class="vk-showcase-muted">Koneksi terputus sebelum berkas terkirim. Periksa jaringan lalu kirim ulang.</p>
      <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Kirim ulang</button>
    </div>
    <div class="vk-state" data-state="success">
      ${renderIcon("centang", kit.iconDialect, 24)}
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
    language: p.language,
  });

  const rendered = renderFrameHtml({
    sanitizedHtml: body,
    tokens: p.tokens,
    platform: p.platform,
    uiStyle: styleDef.slug,
    language: p.language,
    includeInspector: false,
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
