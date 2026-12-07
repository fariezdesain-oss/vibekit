export const DESIGN_PLUGIN_IDS = [
  "carousel",
  "portfolio",
  "scrollytelling",
  "charts",
  "bento-effects",
] as const;

export type DesignPluginId = (typeof DESIGN_PLUGIN_IDS)[number];

export interface DesignPluginDefinition {
  id: DesignPluginId;
  name: string;
  category: string;
  description: string;
  bundlePath: string;
  directives: readonly string[];
  productionPackages: readonly string[];
  htmlContractSnippet: string;
  exampleMarkup: string;
}

export const DESIGN_PLUGIN_CATALOG: readonly DesignPluginDefinition[] = [
  {
    id: "carousel",
    name: "Carousel Interaktif",
    category: "Slider & Showcase",
    description:
      "Slider drag/swipe, tombol prev/next, indikator dots, loop, dan autoplay ramah prefers-reduced-motion berbasis Embla.",
    bundlePath: "/vk-plugins/carousel.js",
    directives: [
      "data-vk-carousel",
      "data-vk-carousel-viewport",
      "data-vk-carousel-prev",
      "data-vk-carousel-next",
      "data-vk-carousel-dots",
      "data-loop",
      "data-autoplay",
    ],
    productionPackages: ["embla-carousel", "embla-carousel-react"],
    htmlContractSnippet:
      'Plugin [carousel]: gunakan wadah [data-vk-carousel] berisi [data-vk-carousel-viewport] (track flex horizontal) serta tombol semantik <button type="button" data-vk-carousel-prev> dan <button type="button" data-vk-carousel-next>, opsional [data-vk-carousel-dots] dan data-loop="true".',
    exampleMarkup: `<div data-vk-carousel data-loop="true">
  <div data-vk-carousel-viewport>
    <div style="display:flex;gap:16px;">
      <article class="vk-card" style="flex:0 0 80%;">Slide 1</article>
      <article class="vk-card" style="flex:0 0 80%;">Slide 2</article>
    </div>
  </div>
  <button type="button" data-vk-carousel-prev aria-label="Slide sebelumnya">Prev</button>
  <button type="button" data-vk-carousel-next aria-label="Slide berikutnya">Next</button>
  <div data-vk-carousel-dots></div>
</div>`,
  },
  {
    id: "portfolio",
    name: "Portofolio & Galeri Interaktif",
    category: "Filter, Lightbox, Tabs",
    description:
      "Filter kategori karya, lightbox modal aksesibel, tab panel, akordion FAQ, dan slider before/after.",
    bundlePath: "/vk-plugins/portfolio.js",
    directives: [
      "data-vk-filter-group",
      "data-vk-filter-trigger",
      "data-vk-filter-item",
      "data-vk-lightbox-trigger",
      "data-vk-tabs",
      "data-vk-accordion",
      "data-vk-compare",
    ],
    productionPackages: ["motion"],
    htmlContractSnippet:
      'Plugin [portfolio]: dukung filter kategori ([data-vk-filter-group], <button data-vk-filter-trigger="all|kategori">, [data-vk-filter-item="kategori"]), lightbox ([data-vk-lightbox-trigger] dengan data-lightbox-title & data-lightbox-desc), tabs ([data-vk-tabs]), accordion ([data-vk-accordion]), dan compare slider ([data-vk-compare]).',
    exampleMarkup: `<div data-vk-filter-group>
  <button type="button" data-vk-filter-trigger="all" aria-pressed="true">Semua</button>
  <button type="button" data-vk-filter-trigger="branding">Branding</button>
  <div data-vk-filter-item="branding" data-vk-lightbox-trigger data-lightbox-title="Studi Kasus Identitas">Karya</div>
</div>`,
  },
  {
    id: "scrollytelling",
    name: "Scrollytelling & Scroll Choreography",
    category: "Scroll & Narasi",
    description:
      "Pin narasi scroll, progress scrub CSS (--vk-progress), efek parallax ringan, dan counter metrik berbasis GSAP ScrollTrigger.",
    bundlePath: "/vk-plugins/scrollytelling.js",
    directives: [
      "data-vk-pin",
      "data-vk-scrub",
      "data-vk-parallax",
      "data-vk-counter",
      "data-speed",
      "data-target",
    ],
    productionPackages: ["gsap", "lenis"],
    htmlContractSnippet:
      'Plugin [scrollytelling]: tandai bagian narasi sticky/pin dengan [data-vk-pin], progress scroll (--vk-progress 0..1) dengan [data-vk-scrub], parallax halus dengan [data-vk-parallax data-speed="0.2"], serta angka teranimasi dengan [data-vk-counter data-target="..."].',
    exampleMarkup: `<section data-vk-scrub>
  <div data-vk-pin>Narasi menempel saat digulir</div>
  <span data-vk-counter data-target="48">48</span>
</section>`,
  },
  {
    id: "charts",
    name: "Dashboard Charts Interaktif",
    category: "Data & Analitik",
    description:
      "Grafik SVG bar, line, area, dan donut interaktif dengan hover/focus tooltip serta toggle seri dari JSON data-config.",
    bundlePath: "/vk-plugins/charts.js",
    directives: ["data-vk-chart", "data-config"],
    productionPackages: ["recharts"],
    htmlContractSnippet:
      'Plugin [charts]: gunakan <div data-vk-chart data-config=\'{"type":"bar|line|area|donut","title":"Pertanyaan Grafik","labels":["Jan","Feb"],"series":[{"name":"Pendapatan","data":[12,18]}]}\'></div> agar dirender interaktif dengan tooltip dan legend.',
    exampleMarkup: `<div data-vk-chart data-config='{"type":"bar","title":"Transaksi Harian","labels":["Sen","Sel","Rab"],"series":[{"name":"Order","data":[14,21,19]}]}'></div>`,
  },
  {
    id: "bento-effects",
    name: "Bento Spotlight & Marquee",
    category: "Micro-Interaction",
    description:
      "Efek pointer spotlight halus pada kartu bento (desktop fine-pointer) serta marquee/ticker yang jeda saat hover dan mati pada reduced-motion.",
    bundlePath: "/vk-plugins/bento-effects.js",
    directives: ["data-vk-spotlight", "data-vk-marquee"],
    productionPackages: ["motion"],
    htmlContractSnippet:
      "Plugin [bento-effects]: tambahkan [data-vk-spotlight] pada kartu bento untuk sorotan pointer halus (--vk-spot-x, --vk-spot-y) dan [data-vk-marquee] pada strip teks/logo yang otomatis pause saat hover/focus dan berhenti pada prefers-reduced-motion.",
    exampleMarkup: `<div class="vk-card" data-vk-spotlight>Kartu Bento Interaktif</div>`,
  },
] as const;

const PLUGIN_BY_ID = new Map<DesignPluginId, DesignPluginDefinition>(
  DESIGN_PLUGIN_CATALOG.map((p) => [p.id, p]),
);

export function isDesignPluginId(value: string): value is DesignPluginId {
  return (DESIGN_PLUGIN_IDS as readonly string[]).includes(value);
}

export function getDesignPluginById(
  id: string | null | undefined,
): DesignPluginDefinition | null {
  if (typeof id !== "string") return null;
  const normalized = id.trim().toLowerCase();
  if (!isDesignPluginId(normalized)) return null;
  return PLUGIN_BY_ID.get(normalized) ?? null;
}

export function listDesignPlugins(): readonly DesignPluginDefinition[] {
  return DESIGN_PLUGIN_CATALOG;
}

export function resolveDesignPlugins(
  ids: readonly string[] | null | undefined,
): DesignPluginDefinition[] {
  if (!ids || ids.length === 0) return [];
  const seen = new Set<DesignPluginId>();
  const resolved: DesignPluginDefinition[] = [];
  for (const raw of ids) {
    const def = getDesignPluginById(raw);
    if (def && !seen.has(def.id)) {
      seen.add(def.id);
      resolved.push(def);
    }
  }
  return resolved;
}

export function normalizeDesignPluginIds(
  ids: readonly string[] | null | undefined,
): DesignPluginId[] {
  return resolveDesignPlugins(ids).map((p) => p.id);
}

export function collectPluginProductionPackages(
  ids: readonly string[] | null | undefined,
): string[] {
  const pkgSet = new Set<string>();
  for (const plugin of resolveDesignPlugins(ids)) {
    for (const pkg of plugin.productionPackages) {
      pkgSet.add(pkg);
    }
  }
  return Array.from(pkgSet);
}

export function buildPluginContractPromptLines(
  ids: readonly string[] | null | undefined,
  language: string = "id",
): string[] {
  const active = resolveDesignPlugins(ids);
  if (active.length === 0) return [];
  const isEn = language === "en";
  return active.map((plugin) =>
    isEn
      ? `Active Plugin [${plugin.id}] (${plugin.name}): use attributes ${plugin.directives.join(", ")}. ${plugin.htmlContractSnippet}`
      : plugin.htmlContractSnippet,
  );
}

export function buildPluginsMarkdownSection(
  ids: readonly string[] | null | undefined,
): string | null {
  const active = resolveDesignPlugins(ids);
  if (active.length === 0) return null;
  const lines = [
    "### Plugin Interaktif Aktif (DesignKit)",
    "",
    ...active.map(
      (p) =>
        `- **${p.name}** (\`${p.id}\`): atribut \`${p.directives.join("`, `")}\` · paket produksi: \`${p.productionPackages.join("`, `")}\``,
    ),
  ];
  return lines.join("\n");
}
