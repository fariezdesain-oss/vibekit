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

    expect(res.errors).toHaveLength(0);
    const warnRules = new Set(res.warnings.map((w) => w.rule));
    expect(warnRules.has("L10")).toBe(true);
    expect(warnRules.has("L11")).toBe(true);
    expect(warnRules.has("L12")).toBe(true);
    expect(warnRules.has("L14")).toBe(true);
    expect(warnRules.has("L15")).toBe(true);
    expect(warnRules.has("L16")).toBe(true);
    expect(warnRules.has("L17")).toBe(true);
    expect(warnRules.has("L19")).toBe(true);
    expect(res.info?.some((i) => i.rule === "L21")).toBe(true);
  });
});

