import { describe, expect, it } from "vitest";
import { contrastRatio } from "@/design/contrast";
import { DEFAULT_DESIGN_FOUNDATIONS } from "@/design/foundations/catalog";
import { sanitizeDesignHtml } from "@/design/sanitize";
import { DESIGN_UI_STYLES } from "@/design/styles/catalog";
import {
  buildChartSnippets,
  type ChartKind,
  type ChartSpec,
  renderChart,
} from "@/design/styles/kit/charts";
import { resolveChartPalette, resolveDesignTokens } from "@/design/tokens";

const ALL_KINDS: readonly ChartKind[] = [
  "bar",
  "line",
  "donut",
  "spark",
  "progress",
];

const REPRESENTATIVE_STYLES = [
  "minimalism",
  "flat-design",
  "neubrutalism",
  "glassmorphism",
  "cyberpunk-scifi",
  "pixel-art-8bit",
  "organic-hand-drawn",
  "bauhaus",
] as const;

const SAMPLE_BAR_SPEC: ChartSpec = {
  title: "Hari apa transaksi paling ramai?",
  unit: "order",
  sample: true,
  points: [
    { label: "Sen", value: 42 },
    { label: "Sel", value: 68 },
    { label: "Rab", value: 55 },
    { label: "Kam", value: 91 },
  ],
};

const SAMPLE_DONUT_3_SPEC: ChartSpec = {
  title: "Kanal mana penyumbang pesanan terbesar?",
  unit: "pesanan",
  sample: true,
  points: [
    { label: "Web", value: 52 },
    { label: "Aplikasi", value: 31 },
    { label: "Kasir", value: 17 },
  ],
};

const LITERAL_COLOR_RE = /#[0-9a-f]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\s*\(/i;
const EMOJI_RE = /\p{Extended_Pictographic}/u;

describe("DesignKit skin-aware chart engine", () => {
  it("all kinds survive sanitizeDesignHtml with no removals across all 37 styles", () => {
    for (const style of DESIGN_UI_STYLES) {
      const snippets = buildChartSnippets(style.slug);
      for (const kind of ALL_KINDS) {
        const html = snippets[kind];
        expect(typeof html).toBe("string");
        expect(html.trim().length).toBeGreaterThan(0);

        const sanitized = sanitizeDesignHtml(html);
        expect(sanitized.sanitized).toEqual([]);
        expect(sanitized.html).not.toMatch(/<text\b/i);
        expect(sanitized.html).not.toMatch(/<ellipse\b/i);
        expect(sanitized.html).not.toMatch(/<use\b/i);
        expect(sanitized.html).not.toContain("shape-rendering");
      }
    }
  });

  it("series colors only use var(--vk-chart-*) with no literal hex/rgb/hsl in chart markup", () => {
    for (const slug of REPRESENTATIVE_STYLES) {
      const snippets = buildChartSnippets(slug);
      for (const kind of ALL_KINDS) {
        const html = snippets[kind];
        expect(html).not.toMatch(LITERAL_COLOR_RE);
        expect(html).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
      }

      expect(snippets.line).toContain("var(--vk-chart-1)");
      expect(snippets.spark).toContain("var(--vk-chart-1)");
      expect(snippets.donut).toContain("var(--vk-chart-1)");
      expect(snippets.donut).toContain("var(--vk-chart-2)");
      expect(snippets.donut).toContain("var(--vk-chart-3)");
      expect(snippets.bar).toContain("var(--vk-chart-");
      expect(snippets.progress).toContain("var(--vk-chart-");
    }
  });

  it("adjacent segments meet 3:1 for every foundation x style and 3-slice donut uses surface separator on wrap", () => {
    for (const foundation of DEFAULT_DESIGN_FOUNDATIONS) {
      for (const style of DESIGN_UI_STYLES) {
        const tokens = resolveDesignTokens(foundation, null, style.slug);
        const palette = resolveChartPalette(tokens);

        expect(contrastRatio(palette.chart1, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart2, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart3, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart4, tokens.color.surface)).toBeGreaterThanOrEqual(3.0);

        expect(contrastRatio(palette.chart1, palette.chart2)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart2, palette.chart3)).toBeGreaterThanOrEqual(3.0);
        expect(contrastRatio(palette.chart3, palette.chart4)).toBeGreaterThanOrEqual(3.0);
      }
    }

    const donut3 = renderChart("donut", SAMPLE_DONUT_3_SPEC, "minimalism");
    expect(donut3).toContain("var(--vk-chart-1)");
    expect(donut3).toContain("var(--vk-chart-2)");
    expect(donut3).toContain("var(--vk-chart-3)");
    expect(donut3).toContain('stroke="var(--vk-color-surface)"');
    expect(donut3).toContain('stroke-width="2"');
    expect(sanitizeDesignHtml(donut3).sanitized).toEqual([]);
  });

  it('title ends with "?" in showcase usage and renders "Data contoh" badge when sample is true', () => {
    const snippets = buildChartSnippets("minimalism");
    for (const kind of ALL_KINDS) {
      const html = snippets[kind];
      const sanitized = sanitizeDesignHtml(html);
      expect(sanitized.visibleText).toContain("Data contoh");
      expect(sanitized.visibleText).toMatch(/\?/);
      expect(html).not.toContain("\u2014");
      expect(html).not.toMatch(EMOJI_RE);
    }

    const nonSample = renderChart(
      "bar",
      { ...SAMPLE_BAR_SPEC, sample: false },
      "minimalism",
    );
    expect(nonSample).not.toContain("Data contoh");
  });

  it("bars and SVG charts expose accessible text alternatives (role=img + aria-label) without SVG <text>", () => {
    const barHtml = renderChart("bar", SAMPLE_BAR_SPEC, "flat-design");
    expect(barHtml).toContain('role="img"');
    expect(barHtml).toMatch(/aria-label="[^"]*Sen[^"]*42[^"]*Kam[^"]*91[^"]*"/);
    expect(barHtml).toContain("--v:");
    expect(barHtml).toContain("vk-chart-bar");

    const lineHtml = renderChart("line", SAMPLE_BAR_SPEC, "minimalism");
    expect(lineHtml).toContain("<svg");
    expect(lineHtml).toContain('role="img"');
    expect(lineHtml).toMatch(/aria-label="[^"]*Sen[^"]*42[^"]*"/);
    expect(lineHtml).not.toMatch(/<text\b/i);

    const donutHtml = renderChart("donut", SAMPLE_DONUT_3_SPEC, "minimalism");
    expect(donutHtml).toContain("<svg");
    expect(donutHtml).toContain('role="img"');
    expect(donutHtml).toMatch(/aria-label="[^"]*Web[^"]*52[^"]*"/);
    expect(donutHtml).not.toMatch(/<text\b/i);

    const sparkHtml = renderChart("spark", SAMPLE_BAR_SPEC, "minimalism");
    expect(sparkHtml).toContain("<svg");
    expect(sparkHtml).toContain('role="img"');
    expect(sparkHtml).toMatch(/aria-label="[^"]*91[^"]*"/);
    expect(sparkHtml).not.toMatch(/<text\b/i);

    const progressHtml = renderChart(
      "progress",
      {
        title: "Seberapa dekat target mingguan?",
        unit: "%",
        sample: true,
        points: [{ label: "Target", value: 74 }],
      },
      "minimalism",
    );
    expect(progressHtml).toContain('role="progressbar"');
    expect(progressHtml).toContain('aria-valuenow="74"');
    expect(progressHtml).toContain("--v:");
  });

  it("produces deterministic, style-differentiated markup and handles edge cases safely", () => {
    const first = renderChart("line", SAMPLE_BAR_SPEC, "pixel-art-8bit");
    const second = renderChart("line", SAMPLE_BAR_SPEC, "pixel-art-8bit");
    expect(first).toBe(second);

    const pixelLine = renderChart("line", SAMPLE_BAR_SPEC, "pixel-art-8bit");
    const softLine = renderChart("line", SAMPLE_BAR_SPEC, "claymorphism");
    const brutalLine = renderChart("line", SAMPLE_BAR_SPEC, "neubrutalism");
    expect(pixelLine).not.toBe(softLine);
    expect(pixelLine).not.toBe(brutalLine);
    expect(softLine).not.toBe(brutalLine);

    const emptySpec: ChartSpec = {
      title: "Apakah ada data kosong?",
      points: [],
    };
    const singleSpec: ChartSpec = {
      title: "Apakah satu titik aman?",
      points: [{ label: "A <script>", value: 0 }],
    };

    for (const kind of ALL_KINDS) {
      for (const spec of [emptySpec, singleSpec]) {
        const html = renderChart(kind, spec, "minimalism");
        expect(html).not.toMatch(/\b(NaN|Infinity|undefined)\b/);
        expect(html).not.toContain("<script>");
        expect(sanitizeDesignHtml(html).sanitized).toEqual([]);
      }
    }
  });
});
