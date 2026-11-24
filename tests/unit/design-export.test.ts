import { unzipSync, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { buildDesignExportZip } from "@/design/export";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { renderFrameHtml } from "@/design/render";
import { renderCssVariables, resolveDesignTokens } from "@/design/tokens";

describe("DesignKit tokens, renderer, and ZIP export", () => {
  const foundation = DEFAULT_DESIGN_FOUNDATIONS[0]!;

  it("renders frame HTML with CSP, unique nonce, tokens, and inspector script", () => {
    const tokens = resolveDesignTokens(foundation, {
      primary: "#0F766E",
      radiusPreset: "round",
    });
    const r1 = renderFrameHtml({
      sanitizedHtml: '<main data-vk-id="v1"><h1>Kasir</h1></main>',
      tokens,
      platform: "web",
    });
    const r2 = renderFrameHtml({
      sanitizedHtml: '<main data-vk-id="v1"><h1>Kasir</h1></main>',
      tokens,
      platform: "web",
    });

    expect(r1.nonce).not.toBe(r2.nonce);
    expect(r1.html).toContain("Content-Security-Policy");
    expect(r1.html).toContain("form-action 'none'");
    expect(r1.html).toContain("base-uri 'none'");
    expect(r1.html).toContain(`nonce-${r1.nonce}`);
    expect(r1.html).toContain("--vk-color-primary: #0F766E;");
    expect(r1.html).toContain('id="vk-inspector"');
  });

  it("builds offline ZIP with DESIGN.md matching CSS variables, manifest.json, and script-free pages", () => {
    const tokens = resolveDesignTokens(foundation, null);
    const zipBytes = buildDesignExportZip({
      projectTitle: "Kasir Warung",
      platform: "web",
      foundation,
      tokens,
      pages: [
        {
          key: "layar-kasir",
          title: "Layar Kasir",
          route: "/kasir",
          purpose: "Mencatat penjualan harian.",
          status: "approved",
          version: 2,
          html: '<main data-vk-id="v1"><h1>Layar Kasir</h1></main>',
        },
      ],
      designNotes: "Gunakan tabel ringkas untuk keranjang.",
    });

    const files = unzipSync(zipBytes);
    expect(Object.keys(files).sort()).toEqual([
      "DESIGN.md",
      "manifest.json",
      "pages/layar-kasir.html",
      "style-reference.html",
    ]);

    const designMd = strFromU8(files["DESIGN.md"]!);
    expect(designMd).toContain(renderCssVariables(tokens, "web"));
    expect(designMd).toContain("## Style Kit");
    expect(designMd).toContain("Gunakan tabel ringkas");

    const refHtml = strFromU8(files["style-reference.html"]!);
    expect(refHtml).toContain('id="vk-kit-base"');
    expect(refHtml).not.toContain("<script");

    const pageHtml = strFromU8(files["pages/layar-kasir.html"]!);
    expect(pageHtml).not.toContain("<script");
    expect(pageHtml).toContain("Layar Kasir");
  });

  it("escapes HTML characters in fallback title and purpose when page html is null", () => {
    const tokens = resolveDesignTokens(foundation, null);
    const zipBytes = buildDesignExportZip({
      projectTitle: "Kasir Warung",
      platform: "web",
      foundation,
      tokens,
      pages: [
        {
          key: "halaman-kosong",
          title: 'Kasir <img src=x onerror=alert(1)>',
          route: "/kosong",
          purpose: 'A & B "quoted"',
          status: "planned",
          version: 0,
          html: null,
        },
      ],
    });

    const files = unzipSync(zipBytes);
    const pageHtml = strFromU8(files["pages/halaman-kosong.html"]!);
    expect(pageHtml).not.toContain("<img src=x");
    expect(pageHtml).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(pageHtml).toContain("A &amp; B &quot;quoted&quot;");
  });

  it("escapes pipe and newline characters in DESIGN.md Markdown table cells", () => {
    const tokens = resolveDesignTokens(foundation, null);
    const zipBytes = buildDesignExportZip({
      projectTitle: "App | Satu\nDua",
      platform: "web",
      foundation,
      tokens,
      pages: [
        {
          key: "beranda",
          title: "Beranda | Utama",
          route: "/beranda",
          purpose: "Ringkasan | cepat\nuntuk kasir",
          status: "planned",
          version: 0,
          html: null,
        },
      ],
    });
    const files = unzipSync(zipBytes);
    const md = strFromU8(files["DESIGN.md"]!);
    expect(md).toContain("# DESIGN.md - App \\| Satu Dua");
    expect(md).toContain(
      "| `beranda` | Beranda \\| Utama | `/beranda` | planned (v0) | Polos / Bawaan (`none`, neutral) | Ringkasan \\| cepat untuk kasir |",
    );
  });

  it("deduplicates colliding sanitized page keys in ZIP and forwards effectLevel, userBrief, and references", () => {
    const tokens = resolveDesignTokens(foundation, null, "neo-brutalism");
    const zipBytes = buildDesignExportZip({
      projectTitle: "Kasir Pro",
      platform: "web",
      foundation,
      uiStyle: "neo-brutalism",
      effectLevel: "calm",
      userBrief: "Fokus transaksi cepat tanpa animasi berlebihan.",
      references: [
        {
          filename: "kasir-sample.png",
          kind: "image",
          mimeType: "image/png",
          sizeBytes: 2048,
        },
      ],
      tokens,
      pages: [
        {
          key: "user/profile",
          title: "Profil A",
          route: "/user/profile",
          purpose: "Halaman profil pertama.",
          status: "approved",
          version: 1,
          html: "<main><h1>Profil A</h1></main>",
        },
        {
          key: "user_profile",
          title: "Profil B",
          route: "/user-profile",
          purpose: "Halaman profil kedua.",
          status: "approved",
          version: 1,
          html: "<main><h1>Profil B</h1></main>",
        },
      ],
    });

    const files = unzipSync(zipBytes);
    expect(files["pages/user_profile.html"]).toBeDefined();
    expect(files["pages/user_profile-2.html"]).toBeDefined();
    expect(strFromU8(files["pages/user_profile.html"]!)).toContain("Profil A");
    expect(strFromU8(files["pages/user_profile-2.html"]!)).toContain("Profil B");

    const manifest = JSON.parse(strFromU8(files["manifest.json"]!)) as {
      pages: Array<{ key: string; file: string }>;
    };
    expect(manifest.pages.map((p) => p.file)).toEqual([
      "pages/user_profile.html",
      "pages/user_profile-2.html",
    ]);

    const md = strFromU8(files["DESIGN.md"]!);
    expect(md).toContain("Intensitas Efek (`calm`)");
    expect(md).toContain("Fokus transaksi cepat tanpa animasi berlebihan.");
    expect(md).toContain("`kasir-sample.png`");
  });

  it("forwards radiusPreset to DESIGN.md, style-reference.html, and pages in ZIP export", () => {
    const tokens = resolveDesignTokens(null, { radiusPreset: "round" }, "neo-brutalism");
    const zipBytes = buildDesignExportZip({
      projectTitle: "Kasir Bulat",
      platform: "web",
      foundation: null,
      uiStyle: "neo-brutalism",
      radiusPreset: "round",
      tokens,
      pages: [
        {
          key: "kasir",
          title: "Kasir",
          route: "/kasir",
          purpose: "Halaman kasir.",
          status: "approved",
          version: 1,
          html: '<main><h1>Kasir</h1><button type="button" class="nb-btn">Bayar</button></main>',
        },
      ],
    });

    const files = unzipSync(zipBytes);
    const md = strFromU8(files["DESIGN.md"]!);
    const refHtml = strFromU8(files["style-reference.html"]!);
    const pageHtml = strFromU8(files["pages/kasir.html"]!);

    expect(md).toContain(`--vk-dna-radius-card: ${tokens.radius.md}px;`);
    expect(refHtml).toContain(`--nb-radius: ${tokens.radius.md}px;`);
    expect(pageHtml).toContain(`--nb-radius: ${tokens.radius.md}px;`);
  });
});

