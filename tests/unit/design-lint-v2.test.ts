import { describe, expect, it } from "vitest";
import { summarizeStyleConformance } from "@/design/focus-helpers";
import { lintDesignPage } from "@/design/lint";
import { sanitizeDesignHtml } from "@/design/sanitize";

function runLint(rawHtml: string, uiStyle = "neo-brutalism") {
  const sanitized = sanitizeDesignHtml(rawHtml);
  return lintDesignPage({
    html: sanitized.html,
    cssText: sanitized.cssText,
    visibleText: sanitized.visibleText,
    sanitized: sanitized.sanitized,
    platform: "web",
    plannedStates: [],
    uiStyle,
  });
}

describe("Style Kit v2 lint rules L27-L29 & focus conformance summary", () => {
  it("L27 flags unlabeled modal, missing close control, and confirm dialog without Cancel", () => {
    const bad = `
      <style>
        @media (hover: hover) and (pointer: fine) { .vk-btn:hover { opacity: 0.9; } }
      </style>
      <main>
        <h1>Daftar Pelanggan</h1>
        <div id="m1" class="vk-modal vk-confirm" role="dialog">
          <div class="vk-modal-panel">
            <h2>Hapus data?</h2>
            <button type="button" class="vk-btn vk-btn--danger">Hapus</button>
          </div>
        </div>
      </main>
    `;
    const res = runLint(bad);
    expect(res.warnings.some((w) => w.rule === "L27")).toBe(true);
    expect(summarizeStyleConformance(res).ok).toBe(false);

    const good = `
      <style>
        @media (hover: hover) and (pointer: fine) { .vk-btn:hover { opacity: 0.9; } }
      </style>
      <main>
        <h1>Daftar Pelanggan</h1>
        <div id="m1" class="vk-modal vk-confirm" role="dialog" aria-modal="true" aria-labelledby="m1-title">
          <a href="#vk-close" class="vk-modal-backdrop" aria-label="Tutup dialog"></a>
          <div class="vk-modal-panel">
            <h2 id="m1-title">Hapus Toko Makmur?</h2>
            <a href="#vk-close" class="vk-btn vk-btn--secondary">Batal</a>
            <button type="button" class="vk-btn vk-btn--danger">Hapus pelanggan</button>
          </div>
        </div>
      </main>
    `;
    const goodRes = runLint(good);
    expect(goodRes.warnings.some((w) => w.rule === "L27")).toBe(false);
  });

  it("L28 flags overly wide measure (> 75ch) and tight body line-height (< 1.4)", () => {
    const bad = `
      <style>
        p { max-width: 96ch; line-height: 1.15; }
        .vk-btn:focus-visible { outline: 2px solid var(--vk-color-accent); }
      </style>
      <main>
        <h1>Laporan Penjualan</h1>
        <p>Ringkasan transaksi harian toko.</p>
        <button type="button" class="vk-btn vk-btn--primary">Unduh laporan</button>
      </main>
    `;
    const res = runLint(bad);
    expect(res.warnings.some((w) => w.rule === "L28")).toBe(true);
  });

  it("L29 flags reflow transitions (width/height/letter-spacing), overshoot > 1.15, and unguarded hover transform", () => {
    const bad = `
      <style>
        .bar { transition: height 200ms cubic-bezier(0.34, 1.56, 0.64, 1); }
        .vk-btn:hover { transform: translateY(-2px); }
      </style>
      <main>
        <h1>Ringkasan</h1>
        <button type="button" class="vk-btn vk-btn--primary">Simpan</button>
      </main>
    `;
    const res = runLint(bad);
    const l29 = res.warnings.find((w) => w.rule === "L29");
    expect(l29).toBeDefined();
    expect(l29!.count).toBeGreaterThanOrEqual(3);
  });

  it("L24 flags monochrome flat stroke icons on emboss and duotone style kits while passing valid dialect icons", () => {
    const flatLineIconHtml = `
      <main>
        <h1>Ringkasan</h1>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M3 10.5L12 3l9 7.5V20H3z" />
        </svg>
      </main>
    `;
    for (const embossOrDuotoneStyle of [
      "claymorphism",
      "neumorphism",
      "glassmorphism",
      "liquid-glass",
      "maximalism",
    ]) {
      const res = runLint(flatLineIconHtml, embossOrDuotoneStyle);
      expect(res.warnings.some((w) => w.rule === "L24")).toBe(true);
    }

    const validDuotoneOrEmbossIconHtml = `
      <main>
        <h1>Ringkasan</h1>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M3 10.5L12 3l9 7.5V20H3z" fill="currentColor" stroke="none" opacity="0.24" />
          <path d="M3 10.5L12 3l9 7.5V20H3z" />
        </svg>
      </main>
    `;
    expect(
      runLint(validDuotoneOrEmbossIconHtml, "glassmorphism").warnings.some(
        (w) => w.rule === "L24",
      ),
    ).toBe(false);
    expect(
      runLint(validDuotoneOrEmbossIconHtml, "claymorphism").warnings.some(
        (w) => w.rule === "L24",
      ),
    ).toBe(false);
  });
});
