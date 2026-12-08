import { describe, expect, it } from "vitest";
import { lintDesignPage } from "@/design/lint";
import { sanitizeDesignHtml } from "@/design/sanitize";

describe("DesignKit lint rules (L01-L21)", () => {
  it("reports L01 error when visible text is too short", () => {
    const clean = sanitizeDesignHtml("<div><h1>Hai</h1></div>");
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: clean.sanitized,
    });
    expect(res.errors.some((e) => e.rule === "L01")).toBe(true);
  });

  it("reports warnings for L10, L11, L12, L14, L15, L16, L17, L19, and info L21", () => {
    const raw = `
      <style>
        .a { color: #111; background: #222; border-color: #333; outline-color: #444; font-size: 10px; }
      </style>
      <script>alert(1)</script>
      <main>
        <h1>Judul Satu</h1>
        <h3>Sub Melompat</h3>
        <p>Lorem ipsum dolor sit amet untuk halaman kasir sederhana yang panjang sekali agar lolos L01.</p>
        <div style="color:#cccccc;background:#ffffff">Kontras rendah</div>
        <img src="data:image/png;base64,AAAA">
        <input type="text">
        <button type="button"></button>
        <nav class="vk-bottom-nav">
          <a href="#" style="height:30px">1</a>
          <a href="#">2</a>
          <a href="#">3</a>
          <a href="#">4</a>
          <a href="#">5</a>
          <a href="#">6</a>
        </nav>
      </main>
    `;
    const clean = sanitizeDesignHtml(raw);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: ["empty", "loading"],
      platform: "mobile",
      sanitized: clean.sanitized,
    });

    expect(res.errors.some((e) => e.rule === "L11")).toBe(true);
    const warnRules = new Set(res.warnings.map((w) => w.rule));
    expect(warnRules.has("L10")).toBe(true);
    expect(warnRules.has("L12")).toBe(true);
    expect(warnRules.has("L14")).toBe(true);
    expect(warnRules.has("L15")).toBe(true);
    expect(warnRules.has("L16")).toBe(true);
    expect(warnRules.has("L17")).toBe(true);
    expect(warnRules.has("L19")).toBe(true);
    expect(res.info?.some((i) => i.rule === "L21")).toBe(true);
  });

  it("reports L18 for missing semantic buttons, div.btn fake buttons, and missing hover/active CSS states, while allowing rgba shadows", () => {
    const badRaw = `
      <style>
        .card { box-shadow: 0 8px 24px rgba(15, 23, 42, 0.2); background-image: radial-gradient(circle, rgba(14,165,233,0.2), transparent); color: var(--vk-color-text); }
        .btn { padding: 8px 16px; }
      </style>
      <main>
        <h1>Kasir Warung</h1>
        <p>Ringkasan transaksi harian toko dan manajemen stok barang untuk hari ini.</p>
        <div class="btn">Simpan Transaksi</div>
      </main>
    `;
    const badClean = sanitizeDesignHtml(badRaw);
    const badRes = lintDesignPage({
      html: badClean.html,
      cssText: badClean.cssText,
      visibleText: badClean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: badClean.sanitized,
    });
    const badRules = new Set([
      ...badRes.errors.map((e) => e.rule),
      ...badRes.warnings.map((w) => w.rule),
    ]);
    expect(badRes.errors.some((e) => e.rule === "L18")).toBe(true);
    expect(badRules.has("L12")).toBe(false);

    const goodRaw = `
      <style>
        .btn { background: var(--vk-color-primary); color: var(--vk-color-primary-contrast); padding: 8px 16px; }
        .btn:hover { transform: translateY(-1px); }
        .btn:active { transform: translateY(1px); }
      </style>
      <main>
        <h1>Kasir Warung</h1>
        <p>Ringkasan transaksi harian toko dan manajemen stok barang untuk hari ini.</p>
        <button type="button" class="btn">Bayar Sekarang</button>
      </main>
    `;
    const goodClean = sanitizeDesignHtml(goodRaw);
    const goodRes = lintDesignPage({
      html: goodClean.html,
      cssText: goodClean.cssText,
      visibleText: goodClean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: goodClean.sanitized,
    });
    expect(goodRes.warnings.some((w) => w.rule === "L18")).toBe(false);

    const noStyleClean = sanitizeDesignHtml(
      `<main><h1>Kasir</h1><p>Isi transaksi penjualan harian yang cukup panjang agar melewati L01.</p><button type="button">Bayar</button></main>`,
    );
    const noStyleRes = lintDesignPage({
      html: noStyleClean.html,
      cssText: noStyleClean.cssText,
      visibleText: noStyleClean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: noStyleClean.sanitized,
    });
    expect(noStyleRes.warnings.some((w) => w.rule === "L18")).toBe(true);

    const cardHoverOnlyClean = sanitizeDesignHtml(
      `<style>.card:hover { transform: translateY(-2px); }</style><main><h1>Kasir</h1><p>Isi transaksi penjualan harian yang cukup panjang agar melewati L01.</p><button type="button">Bayar</button></main>`,
    );
    const cardHoverRes = lintDesignPage({
      html: cardHoverOnlyClean.html,
      cssText: cardHoverOnlyClean.cssText,
      visibleText: cardHoverOnlyClean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: cardHoverOnlyClean.sanitized,
    });
    expect(cardHoverRes.warnings.some((w) => w.rule === "L18")).toBe(true);
  });

  it("passes clean compliant Neo Brutalism markup with zero errors", () => {
    const compliantClean = sanitizeDesignHtml(
      `<style>.nb-card { background: var(--vk-color-surface); } .nb-btn:hover { opacity: 0.9; }</style><main><h1>Portal Kasir</h1><p>Informasi portal transaksi kasir modern dengan antarmuka resmi Neo Brutalism.</p><div class="nb-card"><button type="button" class="nb-btn">Masuk</button></div></main>`,
    );
    const compliantRes = lintDesignPage({
      html: compliantClean.html,
      cssText: compliantClean.cssText,
      visibleText: compliantClean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "neo-brutalism",
      sanitized: compliantClean.sanitized,
    });
    expect(compliantRes.errors).toEqual([]);
    expect(compliantRes.warnings.some((w) => w.rule === "L22")).toBe(false);
  });

  it("skips L18 pseudo-state CSS warning when all interactive controls use official Style Kit button classes", () => {
    const kitStyledClean = sanitizeDesignHtml(
      `<main><h1>Kasir Clay</h1><p>Isi transaksi penjualan harian memakai komponen resmi kit tanpa menulis ulang CSS tombol.</p><button type="button" class="cl-btn cl-btn--primary">Bayar</button></main>`,
    );
    const kitStyledRes = lintDesignPage({
      html: kitStyledClean.html,
      cssText: kitStyledClean.cssText,
      visibleText: kitStyledClean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "claymorphism",
      sanitized: kitStyledClean.sanitized,
    });
    expect(kitStyledRes.warnings.some((w) => w.rule === "L18")).toBe(false);
  });

  it("detects L19 3-digit hex low contrast, L14 rem fonts < 12px, and L16 aria-labelledby/hidden inputs", () => {
    const clean = sanitizeDesignHtml(`
      <style>
        .tiny { font-size: 0.625rem; }
        .btn:hover { opacity: 0.9; }
      </style>
      <main>
        <h1>Form Uji</h1>
        <p class="tiny">Teks pengujian minimal lima puluh karakter agar lolos aturan L01.</p>
        <div style="color:#ccc;background:#fff">Teks pudar</div>
        <span id="lbl-nama">Nama</span>
        <input type="text" aria-labelledby="lbl-nama" />
        <input type="text" hidden />
        <button type="button" class="btn">Simpan</button>
      </main>
    `);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: clean.sanitized,
    });
    const warnRules = new Set(res.warnings.map((w) => w.rule));
    expect(warnRules.has("L14")).toBe(true);
    expect(warnRules.has("L19")).toBe(true);
    expect(warnRules.has("L16")).toBe(false);
  });

  it("L16 counts each unlabeled input once and does not flag input[type=submit|button|reset]", () => {
    const clean = sanitizeDesignHtml(`
      <style>.btn:hover { opacity: 0.9; }</style>
      <main>
        <h1>Form Input Uji</h1>
        <p>Konten formulir pendaftaran toko dengan panjang karakter memadai untuk lolos L01.</p>
        <input type="text">
        <input type="submit" value="Kirim">
        <input type="button" value="Batal">
        <input type="reset" value="Ulangi">
      </main>
    `);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      sanitized: clean.sanitized,
    });
    const l16 = res.warnings.find((w) => w.rule === "L16");
    expect(l16).toBeDefined();
    expect(l16!.count).toBe(1);
  });

  it("avoids false positives on btn-group, .modal-body line-height, transition:border-top-color, em/calc font-size, and sharedCss reduced-motion", () => {
    const clean = sanitizeDesignHtml(`
      <style>
        .modal-body { line-height: 1.2; }
        .tab { transition: border-top-color 150ms ease, border-left-color 150ms ease; }
        .badge-em { font-size: 0.7em; }
        .fluid-title { font-size: calc(0.5rem + 1vw); }
        @keyframes fadeUp { from { opacity: 0; } to { opacity: 1; } }
      </style>
      <main>
        <h1>Ringkasan Operasional Batch #1</h1>
        <p>Semua rincian pesanan dan kontrol form tersedia pada panel utama aplikasi kasir.</p>
        <div class="btn-group">
          <button type="button" class="btn">Simpan</button>
        </div>
      </main>
    `);
    const res = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      sharedCss: `
        .btn:hover, .btn:active, .btn:focus-visible { opacity: 0.9; }
        @media (prefers-reduced-motion: reduce) { * { animation: none; } }
      `,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: clean.sanitized,
    });
    expect(res.errors).toEqual([]);
    const warnRules = new Set(res.warnings.map((w) => w.rule));
    expect(warnRules.has("L14")).toBe(false);
    expect(warnRules.has("L18")).toBe(false);
    expect(warnRules.has("L23")).toBe(false);
    expect(warnRules.has("L28")).toBe(false);
    expect(warnRules.has("L29")).toBe(false);
  });
});

