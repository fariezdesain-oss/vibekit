import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { renderScopedStylePreviewCss } from "@/design/render";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import { renderChart } from "@/design/styles/kit/charts";
import { renderIconWithDna } from "@/design/styles/kit/icons";
import { resolveStyleKit } from "@/design/styles/kit/registry";
import { buildCatalogGoogleFontsHref, resolveDesignTokens } from "@/design/tokens";

const foundation =
  DEFAULT_DESIGN_FOUNDATIONS.find((f) => f.slug === "ramp") ??
  DEFAULT_DESIGN_FOUNDATIONS[0]!;

const fontsHref = buildCatalogGoogleFontsHref([foundation]);

const styleBlocks: string[] = [];
const cards: string[] = [];

for (const style of DESIGN_UI_STYLES) {
  const scopeClass = `vk-cs-${style.slug}`;
  const tokens = resolveDesignTokens(foundation, null, style.slug);
  const kit = resolveStyleKit(style.slug);
  styleBlocks.push(
    renderScopedStylePreviewCss({
      tokens,
      platform: "web",
      uiStyle: style.slug,
      scopeClass,
    }),
  );

  const iconsHtml = (["rumah", "cari", "grafik", "tambah"] as const)
    .map((name) => renderIconWithDna(name, kit.dna.icon, 20))
    .join("");

  const miniBar = renderChart(
    "bar",
    {
      title: "Transaksi mingguan?",
      unit: "order",
      sample: true,
      points: [
        { label: "Sen", value: 42 },
        { label: "Sel", value: 76 },
        { label: "Rab", value: 60 },
      ],
    },
    style.slug,
  );

  cards.push(`<section class="${scopeClass} vk-style-${style.slug} cs-tile">
  <header class="cs-head">
    <strong>${style.number}. ${style.name}</strong>
    <span class="vk-badge">${style.category}</span>
  </header>
  <p class="cs-meta">Radius ${kit.dna.shape.family} · Tepi ${kit.dna.edge.width} ${kit.dna.edge.style} · Gerak ${kit.motion.enter}/${kit.motion.easeName} · Bar ${kit.dna.chart.barShape}</p>
  <div class="vk-cluster">
    <button type="button" class="vk-btn vk-btn--primary vk-btn--sm">Simpan</button>
    <button type="button" class="vk-btn vk-btn--secondary vk-btn--sm">Batal</button>
    <span class="vk-chip" data-active="true">Aktif</span>
    <span class="cs-icons">${iconsHtml}</span>
  </div>
  <div class="vk-field">
    <label for="in-${style.slug}">Nama pelanggan</label>
    <input id="in-${style.slug}" class="vk-input" type="text" value="Toko Sumber Makmur">
  </div>
  ${miniBar}
</section>`);
}

const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>DesignKit Style Kit v2 — Contact Sheet 37 Gaya</title>
  <link href="${fontsHref}" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; padding: 24px; background: #0f172a; color: #f8fafc; font-family: system-ui, sans-serif; }
    h1 { margin: 0 0 8px 0; font-size: 22px; }
    .cs-sub { margin: 0 0 24px 0; font-size: 13px; color: #94a3b8; }
    .cs-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(360px, 1fr)); gap: 20px; }
    .cs-tile { padding: 18px; border-radius: 14px; border: 1px solid #334155; display: flex; flex-direction: column; gap: 12px; }
    .cs-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .cs-meta { margin: 0; font-size: 11px; color: var(--vk-color-muted); }
    .cs-icons { display: inline-flex; align-items: center; gap: 8px; color: var(--vk-color-text); }
    ${styleBlocks.join("\n")}
  </style>
</head>
<body>
  <h1>DesignKit Style Kit v2: Contact Sheet 37 Gaya UI/UX</h1>
  <p class="cs-sub">Fondasi acuan: ${foundation.name}. Alat tinjauan visual berdampingan untuk QA manusia (bukan fitur produk).</p>
  <main class="cs-grid">
    ${cards.join("\n")}
  </main>
</body>
</html>`;

const outDir = path.join(process.cwd(), "docs", "style-kit-qa");
mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "contact-sheet.html");
writeFileSync(outFile, html, "utf8");
console.log(`Generated ${outFile} (${DESIGN_UI_STYLES.length} styles, ${html.length} bytes)`);
