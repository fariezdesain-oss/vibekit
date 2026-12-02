import { unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/design/contrast";
import { generateDesignMd } from "@/design/design-md";
import { buildDesignExportZip } from "@/design/export";
import { lintDesignPage } from "@/design/lint";
import { renderFrameHtml } from "@/design/render";
import { sanitizeDesignHtml } from "@/design/sanitize";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  formatDesignUiStyleDisplayName,
  isCustomDesignUiStyle,
} from "@/design/styles/catalog";
import {
  renderCssVariables,
  resolveChartPalette,
  resolveDesignTokens,
} from "@/design/tokens";
import {
  saveDesignPlanSchema,
  startDesignProjectSchema,
} from "@/lib/schemas/design";
import { getHtmlContract } from "@/mcp/designkit/instructions";
import { shouldApplyReactWebUiGuidance } from "@/mcp/tools/get-next-task";

describe("DesignKit Custom Mode (Mode Bebas) & custom_palette", () => {
  it("defaults startDesignProjectSchema to 'custom' and validates custom_palette in saveDesignPlanSchema", () => {
    const parsedDefault = startDesignProjectSchema.safeParse({
      platform: "web",
      user_brief: "Gunakan gaya minimalist dark dengan kartu bersih",
    });
    expect(parsedDefault.success).toBe(true);
    if (parsedDefault.success) {
      expect(parsedDefault.data.ui_style).toBe(CUSTOM_DESIGN_UI_STYLE_SLUG);
    }

    const parsedPlan = saveDesignPlanSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      custom_palette: {
        name: "Palet Kopi Hangat",
        mode: "light",
        bg: "#FAF6F0",
        surface: "#FFFFFF",
        text: "#1F1612",
        primary: "#8B4513",
        accent: "#D97706",
      },
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          purpose: "Menampilkan ringkasan menu dan pesanan terbaru.",
          route: "/",
          feature_keys: ["menu"],
          sections: ["Header", "Daftar Menu"],
          states: ["empty"],
        },
        {
          key: "kasir",
          title: "Kasir",
          purpose: "Mencatat transaksi penjualan di meja kasir.",
          route: "/kasir",
          feature_keys: ["kasir"],
          sections: ["Keranjang", "Pembayaran"],
          states: ["empty"],
        },
        {
          key: "laporan",
          title: "Laporan",
          purpose: "Rekap pemasukan harian toko.",
          route: "/laporan",
          feature_keys: ["laporan"],
          sections: ["Ringkasan", "Tabel"],
          states: ["empty"],
        },
      ],
    });
    expect(parsedPlan.success).toBe(true);

    const invalidPalette = saveDesignPlanSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      custom_palette: {
        bg: "not-a-hex",
        surface: "#FFFFFF",
        text: "#0F172A",
        primary: "#2563EB",
      },
      pages: parsedPlan.success ? parsedPlan.data.pages : [],
    });
    expect(invalidPalette.success).toBe(false);
    expect(isCustomDesignUiStyle("custom")).toBe(true);
    expect(formatDesignUiStyleDisplayName("custom")).toBe(
      "Bebas (Arahan & Referensi)",
    );
  });

  it("resolves custom tokens & CSS variables with extracted customPalette and readable chart/contrast", () => {
    const tokens = resolveDesignTokens(
      null,
      {
        customPalette: {
          name: "Laut Teduh",
          mode: "dark",
          bg: "#091522",
          surface: "#112233",
          text: "#F0F7FF",
          primary: "#38BDF8",
          accent: "#2DD4BF",
        },
      },
      "custom",
    );

    expect(tokens.mode).toBe("dark");
    expect(tokens.color.bg).toBe("#091522");
    expect(tokens.color.surface).toBe("#112233");
    expect(tokens.color.primary).toBe("#38BDF8");
    expect(contrastRatio(tokens.color.primaryContrast, tokens.color.primary)).toBeGreaterThanOrEqual(4.5);

    const chart = resolveChartPalette(tokens);
    expect(contrastRatio(chart.chart1, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);

    const cssVars = renderCssVariables(tokens, "web", "custom");
    expect(cssVars).toContain("--vk-color-bg: #091522;");
    expect(cssVars).toContain("--vk-color-primary: #38BDF8;");
    expect(cssVars).toContain("--vk-btn-shadow: none;");
  });

  it("renders neutral vk-style-custom frame without preset kit skins and relaxes L12/L20/L22/L24 while enforcing security, L18, and L27", () => {
    const tokens = resolveDesignTokens(null, null, "custom");
    const customHtml = `
      <style>
        .hero-box { background: #FFF7ED; color: #1C1917; border: 2px solid #1C1917; border-radius: 14px; padding: 24px; }
        .sub-chip { background: #FFEDD5; color: #9A3412; border-color: #FDBA74; }
        .accent-box { background: #FEF3C7; color: #78350F; }
        .pill-btn { background: #EA580C; color: #FFFFFF; border-radius: 999px; padding: 12px 20px; border: none; cursor: pointer; }
        .pill-btn:hover { opacity: 0.92; }
        .pill-btn:active { transform: scale(0.98); }
        .pill-btn:focus-visible { outline: 2px solid #0F172A; }
      </style>
      <main>
        <section class="hero-box">
          <h1>Katalog Produk Artisan</h1>
          <p>Pilih barang kebutuhan toko dengan stok harian terpantau rapi dan jelas.</p>
          <div data-state="empty">Belum ada pesanan hari ini.</div>
          <svg width="20" height="20" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>
          <button type="button" class="pill-btn" data-link="kasir">Buka Kasir</button>
        </section>
      </main>
    `;

    const clean = sanitizeDesignHtml(customHtml);
    const lint = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: ["empty"],
      platform: "web",
      uiStyle: "custom",
      sanitized: clean.sanitized,
    });

    expect(lint.errors).toEqual([]);
    const rules = [...lint.errors, ...lint.warnings].map((x) => x.rule);
    expect(rules).not.toContain("L12");
    expect(rules).not.toContain("L20");
    expect(rules).not.toContain("L22");
    expect(rules).not.toContain("L24");

    const rendered = renderFrameHtml({
      sanitizedHtml: clean.html,
      tokens,
      platform: "web",
      uiStyle: "custom",
      includeInspector: false,
    });
    expect(rendered.html).toContain('class="vk-web vk-style-custom"');
    expect(rendered.html).not.toContain(".nb-btn");
    expect(rendered.html).not.toContain(".nb-card");

    // Still catches missing semantic interactive controls (L18)
    const noButtonsClean = sanitizeDesignHtml(
      "<main><h1>Judul Halaman Toko</h1><p>Halaman informasi produk tanpa tombol aksi apa pun yang dapat diklik pengguna.</p></main>",
    );
    const noButtonsLint = lintDesignPage({
      html: noButtonsClean.html,
      cssText: noButtonsClean.cssText,
      visibleText: noButtonsClean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: noButtonsClean.sanitized,
    });
    expect(noButtonsLint.warnings.some((w) => w.rule === "L18")).toBe(true);
  });

  it("generates DESIGN.md and export zip cleanly for custom mode with customPalette", () => {
    const tokens = resolveDesignTokens(
      null,
      {
        customPalette: {
          name: "Palet Referensi",
          mode: "light",
          bg: "#F9FAFB",
          surface: "#FFFFFF",
          text: "#111827",
          primary: "#4F46E5",
        },
      },
      "custom",
    );

    const md = generateDesignMd({
      projectTitle: "Toko Kustom",
      platform: "web",
      foundation: null,
      customPalette: {
        name: "Palet Referensi",
        mode: "light",
        bg: "#F9FAFB",
        surface: "#FFFFFF",
        text: "#111827",
        primary: "#4F46E5",
      },
      uiStyle: "custom",
      tokens,
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Ringkasan",
          status: "drafted",
          version: 1,
        },
      ],
      userBrief: "Ikuti contoh template terlampir",
    });
    expect(md).toContain("Bebas / Kustom");
    expect(md).toContain("Palet Referensi");

    const zipBytes = buildDesignExportZip({
      projectTitle: "Toko Kustom",
      platform: "web",
      foundation: null,
      customPalette: {
        name: "Palet Referensi",
        mode: "light",
        bg: "#F9FAFB",
        surface: "#FFFFFF",
        text: "#111827",
        primary: "#4F46E5",
      },
      uiStyle: "custom",
      tokens,
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Ringkasan",
          status: "drafted",
          version: 1,
          html: '<main><h1>Toko Kustom</h1><button type="button" class="vk-btn">Mulai</button></main>',
        },
      ],
      userBrief: "Ikuti contoh template terlampir",
    });
    const unpacked = unzipSync(zipBytes);
    expect(Object.keys(unpacked)).toContain("DESIGN.md");
    expect(Object.keys(unpacked)).toContain("manifest.json");
    expect(Object.keys(unpacked)).toContain("style-reference.html");
    expect(Object.keys(unpacked)).toContain("pages/beranda.html");
  });

  it("emits valid RuntimeMotionProfile JSON in custom render, Option A HTML/DESIGN.md rules, and React Web UI task applicability", () => {
    const tokens = resolveDesignTokens(null, null, "custom");

    const balancedHtml = renderFrameHtml({
      sanitizedHtml:
        '<main><h1 data-vk-reveal="words">Judul</h1><button type="button" class="vk-btn">Aksi</button></main>',
      tokens,
      platform: "web",
      uiStyle: "custom",
      effectLevel: "balanced",
      includeInspector: true,
    }).html;
    const balancedMatch = /data-vk-motion-profile="([^"]+)"/.exec(balancedHtml);
    expect(balancedMatch).not.toBeNull();
    const balancedProfile = JSON.parse(
      balancedMatch![1]!.replaceAll("&quot;", '"'),
    ) as {
      lenis?: { enabled?: boolean };
      gsapWords?: { enabled?: boolean };
      motionCard?: { enabled?: boolean };
    };
    expect(balancedProfile.lenis?.enabled).toBe(true);
    expect(balancedProfile.gsapWords?.enabled).toBe(true);
    expect(balancedProfile.motionCard?.enabled).toBe(true);

    const calmHtml = renderFrameHtml({
      sanitizedHtml:
        '<main><h1>Judul</h1><button type="button" class="vk-btn">Aksi</button></main>',
      tokens,
      platform: "web",
      uiStyle: "custom",
      effectLevel: "calm",
      includeInspector: true,
    }).html;
    const calmMatch = /data-vk-motion-profile="([^"]+)"/.exec(calmHtml);
    const calmProfile = JSON.parse(
      calmMatch![1]!.replaceAll("&quot;", '"'),
    ) as {
      lenis?: { enabled?: boolean };
      gsapWords?: { enabled?: boolean; y?: number };
      motionCard?: { enabled?: boolean; hoverY?: number; hoverScale?: number };
    };
    expect(calmProfile.lenis?.enabled).toBe(false);
    expect(calmProfile.gsapWords?.enabled).toBe(true);
    expect(calmProfile.gsapWords?.y).toBe(10);
    expect(calmProfile.motionCard?.enabled).toBe(true);
    expect(calmProfile.motionCard?.hoverY).toBe(-2);
    expect(calmProfile.motionCard?.hoverScale).toBe(1.005);

    const contractId = getHtmlContract("web", "id", { isCustomStyle: true });
    expect(contractId).toContain("Lucide");
    expect(contractId).toContain("shadcn/ui");
    expect(contractId).toContain("data-vk-reveal");

    const md = generateDesignMd({
      projectTitle: "Web App",
      platform: "web",
      foundation: null,
      uiStyle: "custom",
      tokens,
      pages: [],
    });
    expect(md).toContain("Tailwind CSS");
    expect(md).toContain("lucide-react");
    expect(md).toContain("GSAP + ScrollTrigger");
    expect(md).toContain("motion.dev");
    expect(md).toContain("lenis.dev");
    expect(md).toContain("shadcn/ui");

    expect(shouldApplyReactWebUiGuidance(["web"], "web")).toBe(true);
    expect(shouldApplyReactWebUiGuidance([], "web")).toBe(true);
    expect(shouldApplyReactWebUiGuidance(["mobile"], "mobile")).toBe(false);
    expect(shouldApplyReactWebUiGuidance(["mobile"], "web")).toBe(false);
  });

  it("skips L30 opaque viewport wrapper warning in custom mode while keeping it for preset styles", () => {
    const shellHtml = `
      <style>
        .app-shell { min-height: 100vh; background: var(--vk-color-bg); color: var(--vk-color-text); }
      </style>
      <main class="app-shell">
        <h1>Beranda Toko</h1>
        <p>Ringkasan katalog dan transaksi harian toko dengan tombol navigasi yang jelas.</p>
        <button type="button" class="vk-btn" data-link="kasir">Buka Kasir</button>
      </main>
    `;
    const clean = sanitizeDesignHtml(shellHtml);

    const customLint = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "custom",
      sanitized: clean.sanitized,
    });
    expect(customLint.warnings.some((w) => w.rule === "L30")).toBe(false);

    const presetLint = lintDesignPage({
      html: clean.html,
      cssText: clean.cssText,
      visibleText: clean.visibleText,
      plannedStates: [],
      platform: "web",
      uiStyle: "neo-brutalism",
      sanitized: clean.sanitized,
    });
    expect(presetLint.warnings.some((w) => w.rule === "L30")).toBe(true);
  });
});
