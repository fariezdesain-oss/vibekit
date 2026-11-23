import { describe, expect, it } from "vitest";
import { getFrameInspectorScript } from "@/design/inspector-script";
import { sanitizeDesignHtml } from "@/design/sanitize";

describe("Style Kit v2 sanitizer & inspector spike", () => {
  it("preserves CSS :target, :has(), and @media (hover: hover) rules for zero-JS modals and interactions", () => {
    const html = `
      <style>
        .vk-modal { display: none; }
        .vk-modal:target { display: flex; }
        .vk-tabs:has(> .vk-tab-input:checked) { opacity: 1; }
        @media (hover: hover) and (pointer: fine) {
          .vk-btn:hover { transform: translateY(-1px); }
        }
      </style>
      <main>
        <a href="#modal-tambah" class="vk-btn vk-btn--primary">Tambah pelanggan</a>
        <div id="modal-tambah" class="vk-modal" role="dialog" aria-modal="true" aria-labelledby="modal-tambah-judul">
          <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup dialog"></a>
          <div class="vk-modal-panel">
            <h2 id="modal-tambah-judul">Tambah pelanggan</h2>
            <a href="#vk-close" class="vk-btn vk-btn--ghost">Tutup</a>
          </div>
        </div>
      </main>
    `;

    const result = sanitizeDesignHtml(html);

    expect(result.cssText).toContain(":target");
    expect(result.cssText).toContain(":has(");
    expect(result.cssText).toContain("hover:hover");
    expect(result.html).toContain('href="#modal-tambah"');
    expect(result.html).toContain('id="modal-tambah"');
    expect(result.html).toContain('href="#vk-close"');
    expect(result.html).toContain('role="dialog"');
    expect(result.html).toContain('aria-modal="true"');
    expect(result.html).toContain('aria-labelledby="modal-tambah-judul"');
  });

  it("preserves safe SVG stroke-dasharray and opacity on shapes for parametric icons and charts", () => {
    const html = `
      <main>
        <svg viewBox="0 0 280 112" width="280" height="112">
          <line x1="8" y1="20" x2="272" y2="20" stroke="var(--vk-color-border)" stroke-width="1" stroke-dasharray="3 3" opacity="0.5"/>
          <path d="M10 90 L120 40 L260 20" fill="none" stroke="var(--vk-chart-1)" stroke-width="2" stroke-dasharray="6,2"/>
          <circle cx="120" cy="40" r="4" fill="var(--vk-chart-1)" opacity="0.9"/>
        </svg>
      </main>
    `;

    const result = sanitizeDesignHtml(html);

    expect(result.html).toContain('stroke-dasharray="3 3"');
    expect(result.html).toContain('stroke-dasharray="6,2"');
    expect(result.html).toContain('opacity="0.5"');
    expect(result.sanitized).toHaveLength(0);
  });

  it("inspector script handles in-page #modal-* links safely without navigating and handles Escape", () => {
    const script = getFrameInspectorScript();
    expect(script).toContain("handleInPageModalHashLink");
    expect(script).toContain("closeOpenTargetModal");
    expect(script).toContain("vk-modal");
    expect(script).toContain("data-open");
    expect(script).toContain("Escape");
  });
});
