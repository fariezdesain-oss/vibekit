import { describe, expect, it } from "vitest";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { lintDesignPage } from "@/design/lint";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import { renderIcon } from "@/design/styles/kit/icons";
import { renderStyleShowcaseBody } from "@/design/styles/kit/showcase";
import { resolveDesignTokens } from "@/design/tokens";

describe("DesignKit Style Kit & Anti-Slop lint rules (L22-L26)", () => {
  it("L22 flags buttons/inputs/cards missing vk-* classes and collapses repeated hits into one warning with count", () => {
    const raw = `
      <style>.btn-raw:hover { opacity: 0.9; }</style>
      <main>
        <h1>Kasir Harian</h1>
        <p>Daftar catatan penjualan dan ringkasan transaksi harian untuk toko cabang.</p>
        <div class="card">
          <input type="text" aria-label="Kode barang">
          <button type="button" class="btn-raw">Tambah</button>
          <button type="button" class="btn-raw">Simpan</button>
        </div>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "minimalism",
      sanitized: clean.sanitized,
    });
    const l22 = res.warnings.filter((w) => w.rule === "L22");
    expect(l22).toHaveLength(1);
    expect(l22[0]!.count).toBeGreaterThanOrEqual(4);
  });

  it("L23 flags transition: all, durations > 400ms, infinite animation on motion dial 1, and keyframes without reduced-motion", () => {
    const raw = `
      <style>
        @keyframes pulse-card { from { opacity: 0.8; } to { opacity: 1; } }
        .vk-btn { transition: all 650ms ease; }
        .vk-btn:hover { opacity: 0.9; }
        .vk-spinner { animation: pulse-card 1s infinite; }
      </style>
      <main>
        <h1>Kasir Minimalis</h1>
        <p>Ringkasan transaksi toko dengan satu tindakan utama yang terukur dan cepat.</p>
        <button type="button" class="vk-btn vk-btn--primary">Simpan</button>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "minimalism",
      sanitized: clean.sanitized,
    });
    expect(res.warnings.some((w) => w.rule === "L23")).toBe(true);
  });

  it("L24 flags SVG icons that mismatch the active style icon dialect or mix dialects", () => {
    const lineIcon = renderIcon("cari", "line-fine", 20);
    const pixelIcon = renderIcon("rumah", "pixel", 20);
    const raw = `
      <style>.vk-btn:hover { opacity: 0.9; }</style>
      <main>
        <h1>Papan Gim 8-Bit</h1>
        <p>Ringkasan progres misi harian dan daftar item yang harus dikumpulkan.</p>
        <button type="button" class="vk-btn vk-btn--primary">${lineIcon}<span>Cari</span></button>
        <span>${pixelIcon}</span>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "pixel-art-8bit",
      sanitized: clean.sanitized,
    });
    expect(res.warnings.some((w) => w.rule === "L24")).toBe(true);
  });

  it('L25 flags "Mulai Sekarang", em dash, buzzwords, and fake trust claims, but allows "Buat Faktur"', () => {
    const badClean = sanitizeDesignHtml(`
      <style>.vk-btn:hover { opacity: 0.9; }</style>
      <main>
        <h1>Portal Kasir \u2014 Revolusioner</h1>
        <p>Dipercaya oleh 10K+ pengguna dengan 99.9% uptime dan sertifikasi SOC 2.</p>
        <button type="button" class="vk-btn vk-btn--primary">Mulai Sekarang</button>
      </main>
    `);
    const badRes = lintDesignPage({
      html: badClean.html,
      cssText: badClean.cssText,
      visibleText: badClean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "minimalism",
      sanitized: badClean.sanitized,
    });
    expect(badRes.warnings.some((w) => w.rule === "L25")).toBe(true);

    const goodClean = sanitizeDesignHtml(`
      <style>.vk-btn:hover { opacity: 0.9; }</style>
      <main>
        <h1>Faktur Penjualan Hari Ini</h1>
        <p>Daftar transaksi toko cabang yang siap ditinjau dan dicetak kasir.</p>
        <button type="button" class="vk-btn vk-btn--primary">Buat Faktur</button>
      </main>
    `);
    const goodRes = lintDesignPage({
      html: goodClean.html,
      cssText: goodClean.cssText,
      visibleText: goodClean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "minimalism",
      sanitized: goodClean.sanitized,
    });
    expect(goodRes.warnings.some((w) => w.rule === "L25")).toBe(false);
  });

  it("L26 flags > 2 backdrop-filter declarations or > 2 large accent glows", () => {
    const raw = `
      <style>
        .vk-nav { backdrop-filter: blur(12px); }
        .vk-card { backdrop-filter: blur(12px); box-shadow: 0 0 28px var(--vk-color-accent); }
        .vk-toast { backdrop-filter: blur(12px); box-shadow: 0 0 32px var(--vk-color-primary); }
        .vk-btn { box-shadow: 0 0 26px var(--vk-color-accent); }
        .vk-btn:hover { opacity: 0.9; }
      </style>
      <main>
        <h1>Panel Kaca Berlebih</h1>
        <p>Tampilan uji coba yang melebihi batas dosis efek blur dan pendar aksen.</p>
        <button type="button" class="vk-btn vk-btn--primary">Simpan</button>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "glassmorphism",
      sanitized: clean.sanitized,
    });
    expect(res.warnings.some((w) => w.rule === "L26")).toBe(true);
  });

  it("L22-L26 stay completely silent on the showcase body of all 37 styles and total warnings never exceed 20", () => {
    const ramp = DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp")!;
    for (const style of DESIGN_UI_STYLES) {
      const tokens = resolveDesignTokens(ramp, null, style.slug);
      const body = renderStyleShowcaseBody({
        slug: style.slug,
        tokens,
        platform: "web",
      });
      const clean = sanitizeDesignHtml(body);
      const res = lintDesignPage({
        html: clean.html,
        cssText: clean.cssText,
        visibleText: clean.visibleText,
        plannedStates: ["empty", "loading", "error", "success"],
        platform: "web",
        uiStyle: style.slug,
        sanitized: clean.sanitized,
      });
      expect(res.warnings.length).toBeLessThanOrEqual(20);
      expect(res.warnings, `${style.slug} triggered showcase warnings`).toEqual([]);
    }
  });
});
