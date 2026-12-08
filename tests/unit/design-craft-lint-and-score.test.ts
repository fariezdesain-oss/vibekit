import { describe, expect, it } from "vitest";
import {
  inferDesignSurfaceMode,
  resolvePageSurfaceMode,
} from "@/design/craft-contract";
import { computeCraftScore } from "@/design/craft-score";
import { lintDesignPage } from "@/design/lint";
import { sanitizeDesignHtml } from "@/design/sanitize";

describe("DesignKit Craft Contract — Surface Modes, L33–L38, Hard Gate, & Craft Score", () => {
  it("infers Impeccable surface modes and honors explicit overrides", () => {
    expect(
      inferDesignSurfaceMode({
        key: "layar-kasir",
        title: "Kasir Harian",
        route: "/kasir",
        purpose: "Mencatat penjualan dan stok produk harian.",
      }),
    ).toBe("operate");

    expect(
      inferDesignSurfaceMode({
        key: "panduan-api",
        title: "Dokumentasi API",
        route: "/docs",
        purpose: "Panduan penggunaan endpoint integrasi.",
      }),
    ).toBe("read");

    expect(
      inferDesignSurfaceMode({
        key: "galeri-karya",
        title: "Galeri Studio",
        route: "/gallery",
        purpose: "Showcase visual proyek pilihan studio.",
      }),
    ).toBe("experience");

    expect(
      inferDesignSurfaceMode({
        key: "beranda-utama",
        title: "VibeKit Cloud",
        route: "/",
        purpose: "Memperkenalkan fitur utama kepada calon pembeli.",
      }),
    ).toBe("persuade");

    expect(
      resolvePageSurfaceMode({
        pageKey: "layar-kasir",
        explicitModes: { "layar-kasir": "experience" },
        page: { route: "/kasir", title: "Kasir", purpose: "Transaksi POS" },
      }),
    ).toBe("experience");
  });

  it("flags L33 nested cards, L34 decorative left stripes, L35 eyebrow pill & pulse dot, L36 filler data, and L37 unsized img", () => {
    const raw = `
      <style>
        .box { border-left: 4px solid #065f4b; padding: 16px; }
        .alert { border-left: 4px solid #991b1b; padding: 12px; }
        .btn { padding: 8px 14px; }
        .btn:hover { opacity: 0.9; }
      </style>
      <main>
        <div class="header">
          <span class="badge pill">Solusi Kasir</span>
          <h1>Kelola Toko Modern</h1>
        </div>
        <span class="dot animate-pulse" aria-hidden="true"></span>
        <div class="card">
          <div class="box">
            <div class="card">Kartu di dalam kartu oleh John Doe dari Acme Corp</div>
          </div>
        </div>
        <img src="data:image/png;base64,AAAA" alt="Tangkapan layar kasir">
        <button type="button" class="btn">Simpan Order</button>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      surfaceMode: "operate",
      sanitized: clean.sanitized,
    });

    const warnRules = new Set(res.warnings.map((w) => w.rule));
    expect(warnRules.has("L33")).toBe(true);
    expect(warnRules.has("L34")).toBe(true);
    expect(warnRules.has("L35")).toBe(true);
    expect(warnRules.has("L36")).toBe(true);
    expect(warnRules.has("L37")).toBe(true);
    expect(res.craftScore).toBeDefined();
    expect(res.craftScore?.surfaceMode).toBe("operate");
  });

  it("allows honest input placeholders like email@example.com without triggering L36 and allows valid status stripes", () => {
    const raw = `
      <style>
        .alert { border-left: 4px solid #991b1b; padding: 12px; }
        .btn { padding: 8px 14px; }
        .btn:hover { opacity: 0.9; }
        @media (min-width: 768px) { .wrap { max-width: 960px; } }
      </style>
      <main class="wrap">
        <h1>Masuk Akun Kasir</h1>
        <p class="alert" role="alert">Sesi Anda berakhir. Masukkan email terdaftar untuk melanjutkan.</p>
        <label for="email">Email</label>
        <input id="email" type="email" placeholder="email@example.com">
        <img src="data:image/png;base64,AAAA" width="120" height="40" alt="Logo Toko">
        <button type="button" class="btn">Masuk Kasir</button>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: clean.sanitized,
    });

    const warnRules = new Set(res.warnings.map((w) => w.rule));
    expect(warnRules.has("L34")).toBe(false);
    expect(warnRules.has("L36")).toBe(false);
    expect(warnRules.has("L37")).toBe(false);
  });

  it("enforces L38 on Mode Bebas default AI blue-purple gradients & pill cards, while allowing approved customPalette hexes and 6 Official Style Kits", () => {
    const defaultGradRaw = `
      <style>
        .hero { background: linear-gradient(135deg, #6366f1, #a855f7); padding: 24px; }
        .card { border-radius: 9999px; padding: 16px; }
        .btn:hover { opacity: 0.9; }
      </style>
      <main>
        <section class="hero card">
          <h1>Ringkasan Keuangan Usaha</h1>
          <p>Pantau omzet dan laba bersih toko cabang setiap hari.</p>
          <button type="button" class="btn">Unduh Laporan</button>
        </section>
      </main>
    `;
    const cleanDefault = sanitizeDesignHtml(defaultGradRaw);
    const resCustomDefault = lintDesignPage({
      html: cleanDefault.html,
      cssText: cleanDefault.cssText,
      visibleText: cleanDefault.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: cleanDefault.sanitized,
    });
    expect(resCustomDefault.warnings.some((w) => w.rule === "L38")).toBe(true);

    // Same gradient hexes approved via custom_palette should NOT trigger L38 gradient warning
    const cleanOnlyGrad = sanitizeDesignHtml(`
      <style>
        .hero { background: linear-gradient(135deg, #6366f1, #a855f7); padding: 24px; }
        .btn:hover { opacity: 0.9; }
      </style>
      <main>
        <section class="hero">
          <h1>Ringkasan Keuangan Usaha</h1>
          <p>Pantau omzet dan laba bersih toko cabang setiap hari.</p>
          <button type="button" class="btn">Unduh Laporan</button>
        </section>
      </main>
    `);
    const resApprovedPalette = lintDesignPage({
      html: cleanOnlyGrad.html,
      cssText: cleanOnlyGrad.cssText,
      visibleText: cleanOnlyGrad.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      allowedCustomHexes: ["#6366f1", "#a855f7"],
      sanitized: cleanOnlyGrad.sanitized,
    });
    expect(resApprovedPalette.warnings.some((w) => w.rule === "L38")).toBe(false);

    // Official 6 Style Kits (e.g. liquid-glass / maximalism) must NOT receive Mode Bebas L38 penalty
    const resKit = lintDesignPage({
      html: cleanDefault.html,
      cssText: cleanDefault.cssText,
      visibleText: cleanDefault.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "liquid-glass",
      sanitized: cleanDefault.sanitized,
    });
    expect(resKit.warnings.some((w) => w.rule === "L38")).toBe(false);
  });

  it("blocks Hard Gate violations (L11 lorem ipsum, L18 all-fake div buttons, L25 em dash & SOC 2) as P0 errors and computes Craft Score grades", () => {
    const cleanOk = sanitizeDesignHtml(`
      <style>
        .btn { padding: 10px 18px; }
        .btn:hover { opacity: 0.9; }
        @media (min-width: 768px) { main { max-width: 1120px; } }
      </style>
      <main>
        <h1>Kasir Warung Sejahtera</h1>
        <p>Catat penjualan barang harian beserta sisa stok toko dengan cepat.</p>
        <div data-state="empty">Belum ada transaksi hari ini. Tambahkan item ke keranjang.</div>
        <button type="button" class="btn">Simpan Penjualan</button>
      </main>
    `);
    const okRes = lintDesignPage({
      html: cleanOk.html,
      cssText: cleanOk.cssText,
      visibleText: cleanOk.visibleText,
      plannedStates: ["empty"],
      platform: "web",
      uiStyle: "custom",
      surfaceMode: "operate",
      sanitized: cleanOk.sanitized,
    });
    expect(okRes.errors).toHaveLength(0);
    expect(okRes.craftScore?.grade).toBe("A");
    expect(okRes.craftScore?.score).toBeGreaterThanOrEqual(90);

    const scoreD = computeCraftScore({
      errors: [
        { rule: "L11", message: "lorem", count: 1, hint: "fix", priority: "P0" },
        { rule: "L25", message: "em dash", count: 1, hint: "fix", priority: "P0" },
      ],
      warnings: [
        { rule: "L19", message: "contrast", count: 1, hint: "fix", priority: "P1" },
      ],
      surfaceMode: "persuade",
    });
    expect(scoreD.score).toBe(42);
    expect(scoreD.grade).toBe("D");
    expect(scoreD.counts).toEqual({ p0: 2, p1: 1, p2: 0 });
  });

  it("allows operational metrics (240 pelanggan, 12 tim, 4.8/5), CSS content em dash, and official .nb-tab/.nb-icon-btn controls", () => {
    const operateDashboard = sanitizeDesignHtml(`
      <style>
        .sep::before { content: "\\2014"; }
        .nb-btn:hover { opacity: 0.9; }
        @media (min-width: 768px) { main { max-width: 1120px; } }
      </style>
      <main>
        <h1>Ringkasan Pelanggan &amp; Tim</h1>
        <p>Terdapat 240 pelanggan aktif di 12 tim cabang dengan skor layanan 4.8/5 bulan ini.</p>
        <div role="tablist">
          <button type="button" class="nb-tab">Aktif</button>
          <button type="button" class="nb-icon-btn" aria-label="Segarkan data">R</button>
          <input type="submit" class="nb-btn" value="Simpan Filter" />
        </div>
        <div data-state="empty">Belum ada pelanggan baru di periode ini.</div>
      </main>
    `);
    const opRes = lintDesignPage({
      html: operateDashboard.html,
      cssText: operateDashboard.cssText,
      visibleText: operateDashboard.visibleText,
      plannedStates: ["empty"],
      platform: "web",
      uiStyle: "neo-brutalism",
      surfaceMode: "operate",
      sanitized: operateDashboard.sanitized,
    });
    expect(opRes.errors).toEqual([]);
    expect(opRes.warnings.some((w) => w.rule === "L22")).toBe(false);
    expect(opRes.warnings.some((w) => w.rule === "L18")).toBe(false);
    expect(opRes.warnings.some((w) => w.rule === "L25")).toBe(false);

    const highScoreWithP0 = computeCraftScore({
      errors: [
        { rule: "L18", message: "fake btn", count: 1, hint: "fix", priority: "P0" },
      ],
      warnings: [],
      surfaceMode: "persuade",
    });
    expect(highScoreWithP0.score).toBe(75);
    expect(highScoreWithP0.grade).toBe("D");

    const orderClean = sanitizeDesignHtml(`
      <main>
        <h1>Daftar Order #1 dan Batch #1</h1>
        <p>Audit catatan kepatuhan HIPAA dan SOC 2 untuk rekam operasional internal.</p>
        <div class="btn-group">
          <button type="button" class="nb-btn">Simpan Order</button>
        </div>
        <label class="nb-check"><input type="checkbox" /> Tandai selesai</label>
        <div data-state="empty">Belum ada data baru.</div>
      </main>
    `);
    const orderRes = lintDesignPage({
      html: orderClean.html,
      cssText: orderClean.cssText,
      sharedCss: `
        .nb-btn:hover { opacity: 0.9; }
        @media (prefers-reduced-motion: reduce) { * { animation: none; } }
      `,
      visibleText: orderClean.visibleText,
      plannedStates: ["empty"],
      platform: "web",
      uiStyle: "neo-brutalism",
      surfaceMode: "operate",
      sanitized: orderClean.sanitized,
    });
    expect(orderRes.errors).toEqual([]);
    expect(orderRes.warnings.some((w) => w.rule === "L22")).toBe(false);
  });
});
