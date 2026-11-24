import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { ChartDna, StyleKitSpec } from "@/design/styles/kit/types";

export type ChartKind = "bar" | "line" | "donut" | "spark" | "progress";

export const CHART_KINDS: readonly ChartKind[] = [
  "bar",
  "line",
  "donut",
  "spark",
  "progress",
] as const;

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ChartSpec {
  title: string;
  unit?: string;
  sample?: boolean;
  points: ReadonlyArray<ChartPoint>;
}

interface NormalizedPoint {
  label: string;
  value: number;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function fmtCoord(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function clampPercent(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function normalizePoints(points: ReadonlyArray<ChartPoint>): NormalizedPoint[] {
  return points.map((p) => ({
    label: p.label.trim() || "-",
    value: Number.isFinite(p.value) ? Math.max(0, p.value) : 0,
  }));
}

function formatValueWithUnit(value: number, unit?: string): string {
  const numStr = fmtNum(value);
  const cleanUnit = unit?.trim();
  if (!cleanUnit) return numStr;
  return cleanUnit === "%" ? `${numStr}%` : `${numStr} ${cleanUnit}`;
}

function buildAriaSummary(spec: ChartSpec, points: readonly NormalizedPoint[]): string {
  if (points.length === 0) {
    return `${spec.title} Belum ada data tersedia.`;
  }
  const summary = points
    .map((p) => `${p.label}: ${formatValueWithUnit(p.value, spec.unit)}`)
    .join(", ");
  return `${spec.title} ${summary}.`;
}

function seriesToken(index: number): string {
  const slot = (index % 4) + 1;
  return `var(--vk-chart-${slot})`;
}

function renderChartHeader(spec: ChartSpec): string {
  const badge = spec.sample
    ? `<span class="vk-badge vk-chart-sample" style="font-size:var(--vk-text-xs);white-space:nowrap;">Data contoh</span>`
    : "";

  return `<figcaption class="vk-chart-head" style="display:flex;align-items:flex-start;justify-content:space-between;gap:var(--vk-space-2, 8px);margin-bottom:var(--vk-space-3, 12px);">
  <strong class="vk-chart-title" style="font-family:var(--vk-font-display);font-size:var(--vk-text-sm);font-weight:600;color:var(--vk-color-text);line-height:1.35;">${escapeHtml(spec.title)}</strong>
  ${badge}
</figcaption>`;
}

function wrapChartCard(
  kind: ChartKind,
  spec: ChartSpec,
  kit: StyleKitSpec,
  bodyHtml: string,
): string {
  const dna = kit.dna.chart;
  const skinTag = `${dna.barShape}-${dna.lineStyle}`;
  const cardClasses = [
    "vk-card",
    "vk-chart-card",
    `vk-chart-card--${kind}`,
    `vk-chart-skin--${dna.barShape}`,
  ].join(" ");

  const shadowStyle =
    "box-shadow:var(--vk-dna-shadow-rest, var(--vk-card-shadow));";
  const cardRadius =
    kit.slug === "neo-brutalism" || kit.slug === "maximalism"
      ? "0px"
      : "var(--vk-dna-radius-card, var(--vk-radius-md))";

  return `<figure class="${cardClasses}" data-chart-kind="${kind}" data-chart-skin="${escapeHtml(skinTag)}" data-chart-style="${escapeHtml(kit.slug)}" style="margin:0;border-radius:${cardRadius};border:var(--vk-dna-edge-width, 1px) var(--vk-dna-edge-style, solid) var(--vk-dna-edge-color, var(--vk-color-border));${shadowStyle}background:var(--vk-dna-card-bg, var(--vk-color-surface));color:var(--vk-color-text);padding:var(--vk-dna-card-pad, var(--vk-space-4, 16px));">
${renderChartHeader(spec)}
${bodyHtml}
</figure>`;
}

function renderEmptyState(kindLabel: string): string {
  return `<div class="vk-state" data-state="empty" role="img" aria-label="${escapeHtml(kindLabel)} kosong" style="padding:var(--vk-space-4, 16px);">
  <span style="font-size:var(--vk-text-xs);color:var(--vk-color-muted);">Belum ada data untuk ${escapeHtml(kindLabel)}.</span>
</div>`;
}

function barDecorationStyle(dna: ChartDna, idx: number, slug: string): string {
  const color = seriesToken(idx);
  const zeroRadius = slug === "neo-brutalism" || slug === "maximalism";
  switch (dna.barShape) {
    case "flat":
      return `background-color:${color};border-radius:${zeroRadius ? "0px" : "2px 2px 0 0"};`;
    case "rounded-top":
      return `background-color:${color};border-radius:6px 6px 0 0;`;
    case "pill":
      return `background-color:${color};border-radius:999px;`;
    case "tonal-pill":
      return `background-color:${color};border-radius:14px 14px 4px 4px;`;
    case "outlined":
      return `background-color:${color};border:2px solid var(--vk-color-text);border-radius:0px;`;
    case "offset-shadow":
      return `background-color:${color};border:2px solid var(--vk-color-text);box-shadow:3px 3px 0 0 var(--vk-color-text);border-radius:2px 2px 0 0;`;
    case "segmented":
      return `background-image:repeating-linear-gradient(180deg, ${color} 0 8px, var(--vk-color-surface) 8px 11px);border-radius:${zeroRadius ? "0px" : "4px 4px 0 0"};`;
    case "hatched":
      return `background-image:repeating-linear-gradient(-45deg, ${color} 0 5px, var(--vk-color-surface) 5px 8px);border:2px solid var(--vk-color-text);border-radius:2px 2px 0 0;`;
    case "ink-hatched":
      return `background-image:repeating-linear-gradient(45deg, ${color} 0 4px, var(--vk-color-surface) 4px 7px);border:2px solid var(--vk-color-text);box-shadow:2px 2px 0 0 var(--vk-color-text);border-radius:0px;`;
    case "extruded-3d":
      return `background-color:${color};border-right:4px solid color-mix(in srgb, ${color} 60%, var(--vk-color-text));border-top:2px solid color-mix(in srgb, ${color} 70%, var(--vk-color-surface));border-radius:3px 3px 0 0;`;
    case "paper-cut":
      return `background-color:${color};border:2px solid var(--vk-color-text);border-radius:8px 3px 0 0;`;
    case "trough":
      return `background-color:${color};border-radius:999px;box-shadow:inset 0 2px 4px var(--vk-fx-highlight);`;
    case "ascii-block":
      return `background-image:repeating-linear-gradient(180deg, ${color} 0 5px, transparent 5px 7px);border:1px solid ${color};border-radius:0px;`;
  }
}

function renderBarChart(spec: ChartSpec, kit: StyleKitSpec): string {
  const dna = kit.dna.chart;
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("grafik batang");
  }

  const maxVal = Math.max(...points.map((p) => p.value), 0);
  const aria = escapeHtml(buildAriaSummary(spec, points));

  const bars = points
    .map((p, idx) => {
      const pct = maxVal > 0 ? clampPercent((p.value / maxVal) * 100) : 0;
      const tip = escapeHtml(
        `${p.label}: ${formatValueWithUnit(p.value, spec.unit)}`,
      );
      const valBadge =
        dna.valueLabel === "direct-top" || dna.valueLabel === "giant-overlay"
          ? `<span style="position:absolute;top:-20px;left:50%;transform:translateX(-50%);font-family:${dna.valueFont};font-size:${dna.valueLabel === "giant-overlay" ? "var(--vk-text-sm)" : "var(--vk-text-xs)"};font-weight:700;color:var(--vk-color-text);white-space:nowrap;">${escapeHtml(fmtNum(p.value))}</span>`
          : "";
      return `<div class="vk-bar-col" style="flex:1;height:100%;display:flex;align-items:flex-end;position:relative;${dna.valueLabel === "direct-top" || dna.valueLabel === "giant-overlay" ? "padding-top:20px;" : ""}">
  ${valBadge}
  <div class="vk-bar vk-tooltip" tabindex="0" data-tooltip="${tip}" data-value="${fmtNum(p.value)}" style="--v:${pct};${barDecorationStyle(dna, idx, kit.slug)}"></div>
</div>`;
    })
    .join("");

  const axisCols = points
    .map((p) => {
      const valText = escapeHtml(formatValueWithUnit(p.value, spec.unit));
      const align = dna.valueLabel === "ruled-left" ? "left" : "center";
      return `<div class="vk-chart-axis-item" style="text-align:${align};min-width:0;${dna.valueLabel === "ruled-left" ? "border-top:2px solid var(--vk-color-text);padding-top:4px;" : ""}">
  <span style="display:block;font-size:var(--vk-text-xs);color:var(--vk-color-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.label)}</span>
  <span style="display:block;font-family:${dna.valueFont};font-size:var(--vk-text-xs);font-weight:600;color:var(--vk-color-text);">${valText}</span>
</div>`;
    })
    .join("");

  const chartRadius =
    kit.slug === "neo-brutalism" || kit.slug === "maximalism"
      ? "0px"
      : "var(--vk-dna-radius-card, var(--vk-radius-md))";

  return `<div class="vk-chart vk-chart-bar" role="img" aria-label="${aria}" data-bar-shape="${dna.barShape}" data-value-label="${dna.valueLabel}" style="border-radius:${chartRadius};gap:var(--vk-space-2, 8px);">${bars}</div>
<div class="vk-chart-axis" style="display:grid;grid-template-columns:repeat(${points.length}, minmax(0, 1fr));gap:var(--vk-space-2, 8px);margin-top:var(--vk-space-2, 8px);">${axisCols}</div>`;
}

interface PlotCoord {
  x: number;
  y: number;
  label: string;
  value: number;
}

function mapPlotCoords(
  points: readonly NormalizedPoint[],
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
): PlotCoord[] {
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const n = points.length;

  return points.map((p, idx) => {
    const x = n === 1 ? (xMin + xMax) / 2 : xMin + (idx / (n - 1)) * (xMax - xMin);
    const y = span === 0 ? (yMin + yMax) / 2 : yMax - ((p.value - min) / span) * (yMax - yMin);
    return { x, y, label: p.label, value: p.value };
  });
}

function buildLinePath(coords: readonly PlotCoord[], dna: ChartDna): string {
  if (coords.length === 0) return "";
  const first = coords[0]!;
  if (coords.length === 1) {
    return `M${fmtCoord(first.x - 10)} ${fmtCoord(first.y)} L${fmtCoord(first.x + 10)} ${fmtCoord(first.y)}`;
  }

  const parts: string[] = [`M${fmtCoord(first.x)} ${fmtCoord(first.y)}`];

  if (dna.lineStyle === "stepped") {
    for (let i = 1; i < coords.length; i += 1) {
      const prev = coords[i - 1]!;
      const curr = coords[i]!;
      const midX = (prev.x + curr.x) / 2;
      parts.push(`H${fmtCoord(midX)} V${fmtCoord(curr.y)} H${fmtCoord(curr.x)}`);
    }
    return parts.join(" ");
  }

  if (dna.lineStyle === "smooth") {
    for (let i = 0; i < coords.length - 1; i += 1) {
      const curr = coords[i]!;
      const next = coords[i + 1]!;
      const midX = (curr.x + next.x) / 2;
      const midY = (curr.y + next.y) / 2;
      if (i === 0) {
        parts.push(`L${fmtCoord(midX)} ${fmtCoord(midY)}`);
      } else {
        parts.push(`Q${fmtCoord(curr.x)} ${fmtCoord(curr.y)} ${fmtCoord(midX)} ${fmtCoord(midY)}`);
      }
    }
    const last = coords[coords.length - 1]!;
    parts.push(`L${fmtCoord(last.x)} ${fmtCoord(last.y)}`);
    return parts.join(" ");
  }

  if (dna.lineStyle === "sketch") {
    for (let i = 1; i < coords.length; i += 1) {
      const prev = coords[i - 1]!;
      const curr = coords[i]!;
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2 + (i % 2 === 0 ? -2.4 : 2.4);
      parts.push(`Q${fmtCoord(midX)} ${fmtCoord(midY)} ${fmtCoord(curr.x)} ${fmtCoord(curr.y)}`);
    }
    return parts.join(" ");
  }

  for (let i = 1; i < coords.length; i += 1) {
    const pt = coords[i]!;
    parts.push(`L${fmtCoord(pt.x)} ${fmtCoord(pt.y)}`);
  }
  return parts.join(" ");
}

function buildAreaPath(
  linePath: string,
  coords: readonly PlotCoord[],
  baselineY: number,
): string {
  if (coords.length === 0) return "";
  const first = coords[0]!;
  const last = coords[coords.length - 1]!;
  const startX = coords.length === 1 ? first.x - 10 : first.x;
  const endX = coords.length === 1 ? last.x + 10 : last.x;
  return `${linePath} L${fmtCoord(endX)} ${fmtCoord(baselineY)} L${fmtCoord(startX)} ${fmtCoord(baselineY)} Z`;
}

function renderGridlines(dna: ChartDna): string {
  if (dna.gridline === "none") return "";
  const ys = [20, 56, 92];
  const stroke =
    dna.gridline === "heavy" || dna.gridline === "ruled"
      ? "var(--vk-color-text)"
      : "var(--vk-color-border)";
  const width = dna.gridline === "heavy" ? "1.5" : "1";
  const opacity =
    dna.gridline === "subtle-dark"
      ? "0.24"
      : dna.gridline === "heavy"
        ? "0.5"
        : "0.45";
  const dashAttr =
    dna.gridline === "dashed"
      ? ` stroke-dasharray="5 3"`
      : dna.gridline === "dotted"
        ? ` stroke-dasharray="2 3"`
        : "";
  return `<g opacity="${opacity}">${ys
    .map(
      (y) =>
        `<line x1="8" y1="${y}" x2="272" y2="${y}" stroke="${stroke}" stroke-width="${width}"${dashAttr}/>`,
    )
    .join("")}</g>`;
}

function renderPointMarkers(
  coords: readonly PlotCoord[],
  dna: ChartDna,
  size: number,
): string {
  switch (dna.marker) {
    case "none":
      return "";
    case "square": {
      const side = size * 2;
      return coords
        .map(
          (c) =>
            `<rect x="${fmtCoord(c.x - size)}" y="${fmtCoord(c.y - size)}" width="${fmtCoord(side)}" height="${fmtCoord(side)}" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.5"/>`,
        )
        .join("");
    }
    case "diamond":
      return coords
        .map(
          (c) =>
            `<polygon points="${fmtCoord(c.x)},${fmtCoord(c.y - size - 0.5)} ${fmtCoord(c.x + size + 0.5)},${fmtCoord(c.y)} ${fmtCoord(c.x)},${fmtCoord(c.y + size + 0.5)} ${fmtCoord(c.x - size - 0.5)},${fmtCoord(c.y)}" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.25"/>`,
        )
        .join("");
    case "ring":
      return coords
        .map(
          (c) =>
            `<circle cx="${fmtCoord(c.x)}" cy="${fmtCoord(c.y)}" r="${fmtCoord(size)}" fill="var(--vk-color-surface)" stroke="var(--vk-chart-1)" stroke-width="2"/>`,
        )
        .join("");
    case "cross":
      return coords
        .map(
          (c) =>
            `<path d="M${fmtCoord(c.x - size)} ${fmtCoord(c.y)}H${fmtCoord(c.x + size)}M${fmtCoord(c.x)} ${fmtCoord(c.y - size)}V${fmtCoord(c.y + size)}" stroke="var(--vk-chart-1)" stroke-width="1.75"/>`,
        )
        .join("");
    case "primary-shapes":
      return coords
        .map((c, idx) => {
          const fill = seriesToken(idx);
          if (idx % 3 === 0) {
            return `<circle cx="${fmtCoord(c.x)}" cy="${fmtCoord(c.y)}" r="${fmtCoord(size)}" fill="${fill}" stroke="var(--vk-color-surface)" stroke-width="1.25"/>`;
          }
          if (idx % 3 === 1) {
            const side = size * 2;
            return `<rect x="${fmtCoord(c.x - size)}" y="${fmtCoord(c.y - size)}" width="${fmtCoord(side)}" height="${fmtCoord(side)}" fill="${fill}" stroke="var(--vk-color-surface)" stroke-width="1.25"/>`;
          }
          return `<polygon points="${fmtCoord(c.x)},${fmtCoord(c.y - size)} ${fmtCoord(c.x + size)},${fmtCoord(c.y + size)} ${fmtCoord(c.x - size)},${fmtCoord(c.y + size)}" fill="${fill}" stroke="var(--vk-color-surface)" stroke-width="1.25"/>`;
        })
        .join("");
    case "circle":
      return coords
        .map(
          (c) =>
            `<circle cx="${fmtCoord(c.x)}" cy="${fmtCoord(c.y)}" r="${fmtCoord(size)}" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.5"/>`,
        )
        .join("");
  }
}

function renderAreaMarkup(areaPath: string, dna: ChartDna): string {
  switch (dna.areaFill) {
    case "none":
      return "";
    case "soft":
      return `<path d="${areaPath}" fill="var(--vk-chart-1)" opacity="0.14" stroke="none"/>`;
    case "gradient-tint":
      return `<path d="${areaPath}" fill="var(--vk-chart-1)" opacity="0.22" stroke="none"/>`;
    case "glass":
      return `<path d="${areaPath}" fill="var(--vk-chart-2)" opacity="0.18" stroke="none"/>`;
    case "aurora":
      return `<path d="${areaPath}" fill="var(--vk-chart-1)" opacity="0.18" stroke="none"/><path d="${areaPath}" fill="var(--vk-chart-3)" opacity="0.1" stroke="none"/>`;
    case "hatched":
      return `<path d="${areaPath}" fill="var(--vk-chart-1)" opacity="0.12" stroke="var(--vk-chart-1)" stroke-width="0.75" stroke-dasharray="3 3"/>`;
  }
}

function renderLineChart(spec: ChartSpec, kit: StyleKitSpec): string {
  const dna = kit.dna.chart;
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("grafik garis");
  }

  const coords = mapPlotCoords(points, 14, 266, 14, 92);
  const linePath = buildLinePath(coords, dna);
  const areaPath = buildAreaPath(linePath, coords, 102);
  const aria = escapeHtml(buildAriaSummary(spec, points));

  const gridLines = renderGridlines(dna);
  const areaMarkup = renderAreaMarkup(areaPath, dna);
  const markers = renderPointMarkers(coords, dna, 3.5);
  const lineDashAttr = dna.lineStyle === "dashed" ? ` stroke-dasharray="6 3"` : "";
  const strokeWidth =
    dna.lineStyle === "bold-ink" ? fmtNum(dna.strokeWidth + 0.5) : fmtNum(dna.strokeWidth);

  const axisBadges = points
    .map((p) => {
      const tip = escapeHtml(
        `${p.label}: ${formatValueWithUnit(p.value, spec.unit)}`,
      );
      return `<span class="vk-tooltip vk-chart-point-chip" tabindex="0" data-tooltip="${tip}" style="display:inline-flex;flex-direction:column;align-items:center;padding:2px var(--vk-space-1, 4px);border-radius:var(--vk-dna-radius-chip, var(--vk-radius-sm));font-size:var(--vk-text-xs);color:var(--vk-color-muted);cursor:pointer;">
  <span>${escapeHtml(p.label)}</span>
  <strong style="font-family:${dna.valueFont};font-weight:600;color:var(--vk-color-text);">${escapeHtml(fmtNum(p.value))}</strong>
</span>`;
    })
    .join("");

  const wrapRadius =
    kit.slug === "neo-brutalism" || kit.slug === "maximalism"
      ? "0px"
      : "var(--vk-dna-radius-card, var(--vk-radius-md))";

  return `<div class="vk-chart-line-wrap" data-line-style="${dna.lineStyle}" data-gridline="${dna.gridline}" data-marker="${dna.marker}" style="background-color:var(--vk-color-surface-alt);border:1px solid var(--vk-color-border);border-radius:${wrapRadius};padding:var(--vk-space-2, 8px);">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 112" width="280" height="112" role="img" aria-label="${aria}" style="display:block;width:100%;height:auto;">
    ${gridLines}
    ${areaMarkup}
    <path d="${linePath}" fill="none" stroke="var(--vk-chart-1)" stroke-width="${strokeWidth}" stroke-linecap="${dna.lineCap}" stroke-linejoin="${dna.lineJoin}"${lineDashAttr}/>
    ${markers}
  </svg>
</div>
<div class="vk-chart-axis" style="display:grid;grid-template-columns:repeat(${points.length}, minmax(0, 1fr));gap:var(--vk-space-1, 4px);margin-top:var(--vk-space-2, 8px);">${axisBadges}</div>`;
}

function polarPoint(cx: number, cy: number, r: number, angleRad: number): [number, number] {
  return [cx + r * Math.cos(angleRad), cy + r * Math.sin(angleRad)];
}

function buildAnnulusSectorPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number,
): string {
  const delta = endAngle - startAngle;
  const largeArc = delta > Math.PI ? 1 : 0;
  const [ox1, oy1] = polarPoint(cx, cy, outerR, startAngle);
  const [ox2, oy2] = polarPoint(cx, cy, outerR, endAngle);
  const [ix2, iy2] = polarPoint(cx, cy, innerR, endAngle);
  const [ix1, iy1] = polarPoint(cx, cy, innerR, startAngle);

  return [
    `M${fmtCoord(ox1)} ${fmtCoord(oy1)}`,
    `A${fmtCoord(outerR)} ${fmtCoord(outerR)} 0 ${largeArc} 1 ${fmtCoord(ox2)} ${fmtCoord(oy2)}`,
    `L${fmtCoord(ix2)} ${fmtCoord(iy2)}`,
    `A${fmtCoord(innerR)} ${fmtCoord(innerR)} 0 ${largeArc} 0 ${fmtCoord(ix1)} ${fmtCoord(iy1)}`,
    "Z",
  ].join(" ");
}

function renderDonutChart(spec: ChartSpec, kit: StyleKitSpec): string {
  const dna = kit.dna.chart;
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("grafik donat");
  }

  const total = points.reduce((acc, p) => acc + p.value, 0);
  const positivePoints = points.filter((p) => p.value > 0);
  const aria = escapeHtml(buildAriaSummary(spec, points));

  const innerR =
    dna.donutStyle === "thin"
      ? 40
      : dna.donutStyle === "thick"
        ? 26
        : 32;
  const outerR = 52;
  const gapRad = dna.donutStyle === "segmented" ? 0.08 : 0;
  const sepWidth = dna.donutStyle === "framed" ? "2.5" : "2";
  const dashAttr = dna.donutStyle === "hatched" ? ` stroke-dasharray="4 2"` : "";

  let segmentsSvg = "";
  if (total <= 0 || positivePoints.length === 0) {
    segmentsSvg = `<circle cx="60" cy="60" r="42" fill="none" stroke="var(--vk-color-border)" stroke-width="18"/>`;
  } else if (dna.donutStyle === "square-ring") {
    // Segmented square ring for pixel/brutal/terminal styles
    let offset = 0;
    const perimeter = 320;
    const rects: string[] = [];
    const positiveCount = positivePoints.length;
    const usableHeight = 92; // y = 14..106 inside 8..112 outer frame
    const gap = positiveCount > 4 ? 4 : 6;
    const barHeight = Math.max(
      8,
      Math.min(18, Math.floor((usableHeight - gap * Math.max(0, positiveCount - 1)) / positiveCount)),
    );
    const step = barHeight + gap;
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i]!;
      if (p.value <= 0) continue;
      const segLen = (p.value / total) * perimeter;
      const barWidth = Math.max(4, Math.round((p.value / total) * 88));
      const yPos = 14 + rects.length * step;
      rects.push(
        `<rect x="16" y="${yPos}" width="${barWidth}" height="${barHeight}" fill="${seriesToken(i)}" stroke="var(--vk-color-surface)" stroke-width="2"/>`,
      );
      offset += segLen;
    }
    segmentsSvg = `<rect x="8" y="8" width="104" height="104" fill="none" stroke="var(--vk-color-border)" stroke-width="2" data-len="${Math.round(offset)}"/>${rects.join("")}`;
  } else if (positivePoints.length === 1) {
    const firstIdx = points.indexOf(positivePoints[0]!);
    segmentsSvg = `<circle cx="60" cy="60" r="42" fill="none" stroke="${seriesToken(firstIdx)}" stroke-width="${outerR - innerR}"/>`;
  } else {
    let cursor = -Math.PI / 2;
    const paths: string[] = [];
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i]!;
      if (p.value <= 0) continue;
      const sweep = (p.value / total) * Math.PI * 2;
      const startA = cursor + gapRad / 2;
      const endA = cursor + Math.max(0.05, sweep - gapRad / 2);
      const d = buildAnnulusSectorPath(60, 60, outerR, innerR, startA, endA);
      paths.push(
        `<path d="${d}" fill="${seriesToken(i)}" stroke="var(--vk-color-surface)" stroke-width="${sepWidth}" stroke-linejoin="${dna.lineJoin}"${dashAttr}/>`,
      );
      cursor += sweep;
    }
    if (dna.donutStyle === "framed") {
      paths.push(
        `<circle cx="60" cy="60" r="54" fill="none" stroke="var(--vk-color-text)" stroke-width="1.5"/>`,
      );
    }
    segmentsSvg = paths.join("");
  }

  const swatchRadius =
    dna.legend === "list-square" ||
    kit.slug === "neo-brutalism" ||
    kit.slug === "maximalism"
      ? "0px"
      : "999px";
  const legendItems = points
    .map((p, idx) => {
      const share = total > 0 ? Math.round((p.value / total) * 100) : 0;
      const valText = escapeHtml(formatValueWithUnit(p.value, spec.unit));
      const pillStyle =
        dna.legend === "pills"
          ? "padding:3px 8px;border-radius:999px;border:1px solid var(--vk-color-border);background-color:var(--vk-color-surface-alt);"
          : dna.legend === "mono-table"
            ? "padding:2px 0;border-bottom:1px dashed var(--vk-color-border);font-family:var(--vk-font-mono);"
            : "";
      return `<li style="display:flex;align-items:center;justify-content:space-between;gap:var(--vk-space-2, 8px);font-size:var(--vk-text-xs);${pillStyle}">
  <span style="display:inline-flex;align-items:center;gap:var(--vk-space-2, 8px);color:var(--vk-color-text);">
    <span aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:${swatchRadius};background-color:${seriesToken(idx)};flex-shrink:0;"></span>
    <span>${escapeHtml(p.label)}</span>
  </span>
  <span style="font-family:${dna.valueFont};font-weight:600;color:var(--vk-color-muted);">${valText} (${share}%)</span>
</li>`;
    })
    .join("");

  const totalLabel = escapeHtml(fmtNum(total));
  const unitLabel = spec.unit?.trim() ? escapeHtml(spec.unit.trim()) : "total";
  const centerOverlay =
    dna.donutStyle === "square-ring"
      ? ""
      : `<div class="vk-chart-donut-center" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center;">
      <strong style="font-family:${dna.valueFont};font-size:var(--vk-text-md);font-weight:700;line-height:1.1;color:var(--vk-color-text);">${totalLabel}</strong>
      <small style="font-size:var(--vk-text-xs);color:var(--vk-color-muted);">${unitLabel}</small>
    </div>`;

  return `<div class="vk-chart-donut" data-donut-style="${dna.donutStyle}" data-legend="${dna.legend}" style="display:flex;flex-wrap:wrap;align-items:center;gap:var(--vk-space-4, 16px);">
  <div class="vk-chart-donut-wrap" style="position:relative;width:120px;height:120px;flex-shrink:0;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="${aria}" style="display:block;width:120px;height:120px;">
      ${segmentsSvg}
    </svg>
    ${centerOverlay}
  </div>
  <ul class="vk-chart-legend" style="list-style:none;margin:0;padding:0;flex:1;min-width:140px;display:flex;flex-direction:column;gap:var(--vk-space-2, 8px);">
    ${legendItems}
  </ul>
</div>`;
}

function renderSparkChart(spec: ChartSpec, kit: StyleKitSpec): string {
  const dna = kit.dna.chart;
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("sparkline");
  }

  const coords = mapPlotCoords(points, 6, 134, 6, 36);
  const linePath = buildLinePath(coords, dna);
  const areaPath = buildAreaPath(linePath, coords, 40);
  const lastCoord = coords[coords.length - 1]!;
  const firstPoint = points[0]!;
  const lastPoint = points[points.length - 1]!;
  const delta = lastPoint.value - firstPoint.value;
  const deltaPrefix = delta > 0 ? "+" : "";
  const deltaText = `${deltaPrefix}${fmtNum(delta)}`;
  const aria = escapeHtml(buildAriaSummary(spec, points));

  const endMarker =
    dna.marker === "none"
      ? ""
      : renderPointMarkers([lastCoord], dna, 3.2);
  const lineDashAttr = dna.lineStyle === "dashed" ? ` stroke-dasharray="5 3"` : "";

  return `<div class="vk-chart-spark" style="display:flex;align-items:center;justify-content:space-between;gap:var(--vk-space-3, 12px);">
  <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
    <strong style="font-family:${dna.valueFont};font-size:var(--vk-text-xl);font-weight:700;line-height:1.1;color:var(--vk-color-text);">${escapeHtml(formatValueWithUnit(lastPoint.value, spec.unit))}</strong>
    <span style="font-size:var(--vk-text-xs);color:var(--vk-color-muted);">${escapeHtml(lastPoint.label)} (${escapeHtml(deltaText)} dari ${escapeHtml(firstPoint.label)})</span>
  </div>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 44" width="140" height="44" role="img" aria-label="${aria}" style="flex-shrink:0;width:140px;height:44px;">
    ${renderAreaMarkup(areaPath, dna)}
    <path d="${linePath}" fill="none" stroke="var(--vk-chart-1)" stroke-width="${fmtNum(dna.strokeWidth)}" stroke-linecap="${dna.lineCap}" stroke-linejoin="${dna.lineJoin}"${lineDashAttr}/>
    ${endMarker}
  </svg>
</div>`;
}

function renderProgressChart(spec: ChartSpec, kit: StyleKitSpec): string {
  const dna = kit.dna.chart;
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("progres target");
  }

  const maxRaw = Math.max(...points.map((p) => p.value), 0);
  const scaleMax =
    spec.unit?.trim() === "%" && maxRaw <= 100
      ? 100
      : maxRaw > 0
        ? maxRaw
        : 100;

  const progressRadius =
    dna.progressStyle === "square" ||
    dna.progressStyle === "xp-blocks" ||
    dna.progressStyle === "mono-blocks" ||
    kit.slug === "neo-brutalism" ||
    kit.slug === "maximalism"
      ? "0px"
      : "999px";

  const rows = points
    .map((p, idx) => {
      const pct = clampPercent((p.value / scaleMax) * 100);
      const valText = escapeHtml(formatValueWithUnit(p.value, spec.unit));
      const rowAria = escapeHtml(`${p.label}: ${formatValueWithUnit(p.value, spec.unit)}`);
      const swatchRadius = progressRadius === "0px" ? "0px" : "999px";
      return `<div class="vk-chart-progress-item" style="display:flex;flex-direction:column;gap:var(--vk-space-1, 4px);">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--vk-space-2, 8px);font-size:var(--vk-text-xs);">
    <span style="display:inline-flex;align-items:center;gap:var(--vk-space-2, 8px);color:var(--vk-color-text);font-weight:500;">
      <span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:${swatchRadius};background-color:${seriesToken(idx)};flex-shrink:0;"></span>
      <span>${escapeHtml(p.label)}</span>
    </span>
    <span style="font-family:${dna.valueFont};font-weight:600;color:var(--vk-color-text);">${valText}</span>
  </div>
  <div class="vk-progress" data-progress-style="${dna.progressStyle}" role="progressbar" aria-valuenow="${fmtNum(p.value)}" aria-valuemin="0" aria-valuemax="${fmtNum(scaleMax)}" aria-label="${rowAria}" style="--v:${pct};border-radius:${progressRadius};"></div>
</div>`;
    })
    .join("");

  return `<div class="vk-chart-progress" role="group" aria-label="${escapeHtml(buildAriaSummary(spec, points))}" style="display:flex;flex-direction:column;gap:var(--vk-space-3, 12px);">${rows}</div>`;
}

export function renderChartWithKit(
  kind: ChartKind,
  spec: ChartSpec,
  kit: StyleKitSpec,
): string {
  let bodyHtml: string;
  switch (kind) {
    case "bar":
      bodyHtml = renderBarChart(spec, kit);
      break;
    case "line":
      bodyHtml = renderLineChart(spec, kit);
      break;
    case "donut":
      bodyHtml = renderDonutChart(spec, kit);
      break;
    case "spark":
      bodyHtml = renderSparkChart(spec, kit);
      break;
    case "progress":
      bodyHtml = renderProgressChart(spec, kit);
      break;
  }

  return wrapChartCard(kind, spec, kit, bodyHtml);
}

export function renderChart(
  kind: ChartKind,
  spec: ChartSpec,
  slug: string,
): string {
  return renderChartWithKit(kind, spec, resolveStyleKit(slug));
}

const SHOWCASE_CHART_SPECS: Record<ChartKind, ChartSpec> = {
  bar: {
    title: "Hari apa transaksi toko paling ramai?",
    unit: "order",
    sample: true,
    points: [
      { label: "Sen", value: 42 },
      { label: "Sel", value: 64 },
      { label: "Rab", value: 58 },
      { label: "Kam", value: 86 },
    ],
  },
  line: {
    title: "Bagaimana tren kunjungan tujuh hari terakhir?",
    unit: "sesi",
    sample: true,
    points: [
      { label: "Min", value: 120 },
      { label: "Sen", value: 145 },
      { label: "Sel", value: 138 },
      { label: "Rab", value: 174 },
      { label: "Kam", value: 192 },
    ],
  },
  donut: {
    title: "Kanal mana yang paling banyak membawa pesanan?",
    unit: "pesanan",
    sample: true,
    points: [
      { label: "Web", value: 52 },
      { label: "Aplikasi", value: 31 },
      { label: "Kasir", value: 17 },
    ],
  },
  spark: {
    title: "Apakah waktu muat halaman membaik minggu ini?",
    unit: "ms",
    sample: true,
    points: [
      { label: "Sen", value: 420 },
      { label: "Sel", value: 380 },
      { label: "Rab", value: 350 },
      { label: "Kam", value: 310 },
      { label: "Jum", value: 285 },
    ],
  },
  progress: {
    title: "Seberapa dekat target omzet bulan berjalan?",
    unit: "%",
    sample: true,
    points: [
      { label: "Target utama", value: 74 },
      { label: "Pelanggan baru", value: 58 },
    ],
  },
};

export function buildChartSnippets(slug: string): Record<ChartKind, string> {
  return {
    bar: renderChart("bar", SHOWCASE_CHART_SPECS.bar, slug),
    line: renderChart("line", SHOWCASE_CHART_SPECS.line, slug),
    donut: renderChart("donut", SHOWCASE_CHART_SPECS.donut, slug),
    spark: renderChart("spark", SHOWCASE_CHART_SPECS.spark, slug),
    progress: renderChart("progress", SHOWCASE_CHART_SPECS.progress, slug),
  };
}
