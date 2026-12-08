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
      "index.html",
      "manifest.json",
      "pages/layar-kasir.html",
      "style-reference.html",
      "tokens/figma-variables.json",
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

    const figmaTokens = JSON.parse(
      strFromU8(files["tokens/figma-variables.json"]!),
    ) as { $metadata: { format: string }; color: { primary: { $type: string; $value: string } } };
    expect(figmaTokens.$metadata.format).toBe("w3c-design-tokens");
    expect(figmaTokens.color.primary.$type).toBe("color");
    expect(figmaTokens.color.primary.$value).toBe(tokens.color.primary);

    const viewerHtml = strFromU8(files["index.html"]!);
    expect(viewerHtml).toContain('id="vk-prototype-pages"');
    expect(viewerHtml).toContain("Layar Kasir");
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
      "| `beranda` | Beranda \\| Utama | `/beranda` | `operate` | planned (v0) | Polos / Bawaan (`none`, neutral) | Ringkasan \\| cepat untuk kasir |",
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

  it("forwards custom typography and sharedCss into DESIGN.md, figma-variables.json, pages/*.html, and index.html", () => {
    const typography = {
      display: "Instrument Serif" as const,
      body: "Inter" as const,
      mono: "Geist Mono" as const,
    };
    const sharedCss = ".studio-shell { max-width: 1200px; margin: 0 auto; }";
    const tokens = resolveDesignTokens(
      null,
      { typography, sharedCss },
      "custom",
    );
    const zipBytes = buildDesignExportZip({
      projectTitle: "Studio Mewah",
      platform: "web",
      foundation: null,
      typography,
      sharedCss,
      uiStyle: "custom",
      tokens,
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Halaman utama studio mewah.",
          status: "approved",
          version: 1,
          html: '<main class="studio-shell"><h1>Studio Mewah</h1><button type="button" data-link="katalog">Katalog</button></main>',
        },
      ],
    });

    const files = unzipSync(zipBytes);
    const md = strFromU8(files["DESIGN.md"]!);
    const pageHtml = strFromU8(files["pages/beranda.html"]!);
    const figma = JSON.parse(
      strFromU8(files["tokens/figma-variables.json"]!),
    ) as { typography: { fontFamily: { display: { $value: string }; mono: { $value: string } } } };
    const viewerHtml = strFromU8(files["index.html"]!);

    expect(md).toContain("Display `Instrument Serif` · Body `Inter` · Mono `Geist Mono`");
    expect(md).toContain("Master Components CSS");
    expect(md).toContain(".studio-shell");
    expect(pageHtml).toContain(`<style id="vk-shared">.studio-shell{max-width:1200px;margin:0 auto}</style>`);
    expect(figma.typography.fontFamily.display.$value).toBe("Instrument Serif");
    expect(figma.typography.fontFamily.mono.$value).toBe("Geist Mono");
    expect(viewerHtml).toContain("Studio Mewah - Interactive Prototype");
  });

  it("allows img-src 'self' data: in exported pages/*.html when relative media assets exist while keeping canvas strict", () => {
    const tokens = resolveDesignTokens(foundation, null);
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
    const zipBytes = buildDesignExportZip({
      projectTitle: "Toko Aset",
      platform: "web",
      foundation,
      tokens,
      mediaAssets: [
        {
          id: "media-1",
          slug: "logo-toko",
          filename: "logo.png",
          altText: "Logo Toko",
          mimeType: "image/png",
          width: 1,
          height: 1,
          sizeBytes: 68,
          dataBase64: pngBase64,
          createdAt: "2026-12-08T00:00:00.000Z",
        },
      ],
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Halaman utama toko.",
          status: "approved",
          version: 1,
          html: '<main><img src="vk-asset://logo-toko" alt="Logo Toko" width="40" height="40"></main>',
        },
      ],
    });

    const files = unzipSync(zipBytes);
    const pageHtml = strFromU8(files["pages/beranda.html"]!);
    expect(pageHtml).toContain('src="../assets/logo-toko.png"');
    expect(pageHtml).toContain("img-src 'self' data:;");

    const viewerHtml = strFromU8(files["index.html"]!);
    expect(viewerHtml).toContain("data:image/png;base64,");
    expect(viewerHtml).not.toContain("img-src 'self' data:;");

    const canvasFrame = renderFrameHtml({
      sanitizedHtml: '<main><img src="vk-asset://logo-toko" alt="Logo"></main>',
      tokens,
      platform: "web",
      mediaAssets: { "logo-toko": `data:image/png;base64,${pngBase64}` },
    });
    expect(canvasFrame.html).toContain("img-src data:;");
    expect(canvasFrame.html).not.toContain("img-src 'self'");
  });

  it("exports sandbox/*.tsx and DESIGN.md Open Sandbox / surface metadata, avoids placeholder collision, and guards openModalByHash", () => {
    const tokens = resolveDesignTokens(foundation, {
      typography: {
        display: "Archivo Black",
        body: "Inter",
        mono: "JetBrains Mono",
      },
    });
    const zipBytes = buildDesignExportZip({
      projectTitle: "Sandbox Export",
      platform: "web",
      foundation,
      uiStyle: "custom",
      tokens,
      sandboxMode: "open_sandbox",
      sandboxDependencies: { three: "0.170.0" },
      designRead: "Modular interactive scene with high contrast cards.",
      pageSurfaceModes: { beranda: "persuade" },
      pages: [
        {
          key: "beranda",
          title: "Beranda",
          route: "/",
          purpose: "Hero interaktif",
          status: "approved",
          version: 2,
          html: '<main><section id="fitur"><h2>/*VK_SHARED_KIT_CSS*/</h2></section><a href="#fitur">Ke Fitur</a></main>',
          sandboxCode:
            'import React from "react";\nexport default function Hero() { return <main>Sandbox TSX</main>; }',
        },
      ],
    });

    const files = unzipSync(zipBytes);
    expect(files["sandbox/beranda.tsx"]).toBeDefined();
    expect(strFromU8(files["sandbox/beranda.tsx"]!)).toContain("Sandbox TSX");
    const designMd = strFromU8(files["DESIGN.md"]!);
    expect(designMd).toContain("Open Sandbox");
    expect(designMd).toContain("three@0.170.0");
    expect(designMd).toContain("Modular interactive scene");

    const viewerHtml = strFromU8(files["index.html"]!);
    expect(viewerHtml).toContain("target.classList.contains('vk-modal')");
    expect(viewerHtml).toContain("target.getAttribute('role') === 'dialog'");
    expect(viewerHtml).not.toContain('<style id=\\"vk-kit\\">"');
  });
});

