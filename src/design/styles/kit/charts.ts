import { resolveStyleKit } from "@/design/styles/kit/registry";
import type { StyleKitSpec } from "@/design/styles/kit/types";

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

type ChartSkinVariant = "pixel" | "brutal" | "hud" | "hand" | "soft" | "clean";

interface ChartSkin {
  variant: ChartSkinVariant;
  strokeWidth: string;
  lineCap: "round" | "square";
  lineJoin: "round" | "miter";
  barRadius: string;
  progressRadius: string;
  cardRadius: string;
  valueFont: string;
  squareMarkers: boolean;
  steppedLine: boolean;
  smoothLine: boolean;
}

interface NormalizedPoint {
  label: string;
  value: number;
}

const SOFT_SLUGS = new Set([
  "neumorphism",
  "claymorphism",
  "glassmorphism",
  "liquid-glass",
  "spatial-ui",
  "corporate-memphis",
]);

const BRUTAL_SLUGS = new Set([
  "brutalism",
  "neubrutalism",
  "bauhaus",
  "high-contrast",
]);

function resolveChartSkin(kit: StyleKitSpec): ChartSkin {
  if (kit.slug === "pixel-art-8bit" || kit.iconDialect === "pixel") {
    return {
      variant: "pixel",
      strokeWidth: "2.25",
      lineCap: "square",
      lineJoin: "miter",
      barRadius: "0px",
      progressRadius: "0px",
      cardRadius: "0px",
      valueFont: "var(--vk-font-mono)",
      squareMarkers: true,
      steppedLine: true,
      smoothLine: false,
    };
  }

  if (BRUTAL_SLUGS.has(kit.slug)) {
    return {
      variant: "brutal",
      strokeWidth: "2.75",
      lineCap: "square",
      lineJoin: "miter",
      barRadius: "0px",
      progressRadius: "2px",
      cardRadius: "var(--vk-radius-sm)",
      valueFont: "var(--vk-font-mono)",
      squareMarkers: true,
      steppedLine: false,
      smoothLine: false,
    };
  }

  if (kit.iconDialect === "hud") {
    return {
      variant: "hud",
      strokeWidth: "2",
      lineCap: "square",
      lineJoin: "miter",
      barRadius: "2px",
      progressRadius: "2px",
      cardRadius: "var(--vk-radius-sm)",
      valueFont: "var(--vk-font-mono)",
      squareMarkers: true,
      steppedLine: false,
      smoothLine: false,
    };
  }

  if (kit.iconDialect === "hand") {
    return {
      variant: "hand",
      strokeWidth: "2.25",
      lineCap: "round",
      lineJoin: "round",
      barRadius: "var(--vk-radius-sm) var(--vk-radius-sm) 0 0",
      progressRadius: "999px",
      cardRadius: "var(--vk-radius-md)",
      valueFont: "var(--vk-font-body)",
      squareMarkers: false,
      steppedLine: false,
      smoothLine: true,
    };
  }

  if (SOFT_SLUGS.has(kit.slug)) {
    return {
      variant: "soft",
      strokeWidth: "2.25",
      lineCap: "round",
      lineJoin: "round",
      barRadius: "var(--vk-radius-md) var(--vk-radius-md) 0 0",
      progressRadius: "999px",
      cardRadius: "var(--vk-radius-lg)",
      valueFont: "var(--vk-font-body)",
      squareMarkers: false,
      steppedLine: false,
      smoothLine: true,
    };
  }

  return {
    variant: "clean",
    strokeWidth: "2",
    lineCap: "round",
    lineJoin: "round",
    barRadius: "var(--vk-radius-sm) var(--vk-radius-sm) 0 0",
    progressRadius: "999px",
    cardRadius: "var(--vk-radius-md)",
    valueFont: "var(--vk-font-body)",
    squareMarkers: false,
    steppedLine: false,
    smoothLine: false,
  };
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
  skin: ChartSkin,
  slug: string,
  bodyHtml: string,
): string {
  const cardClasses = [
    "vk-card",
    "vk-chart-card",
    `vk-chart-card--${kind}`,
    `vk-chart-skin--${skin.variant}`,
  ].join(" ");

  return `<figure class="${cardClasses}" data-chart-kind="${kind}" data-chart-skin="${skin.variant}" data-chart-style="${escapeHtml(slug)}" style="margin:0;border-radius:${skin.cardRadius};border:var(--vk-card-border);box-shadow:var(--vk-card-shadow);background-color:var(--vk-color-surface);color:var(--vk-color-text);padding:var(--vk-space-4, 16px);">
${renderChartHeader(spec)}
${bodyHtml}
</figure>`;
}

function renderEmptyState(kindLabel: string): string {
  return `<div class="vk-state" data-state="empty" role="img" aria-label="${escapeHtml(kindLabel)} kosong" style="padding:var(--vk-space-4, 16px);">
  <span style="font-size:var(--vk-text-xs);color:var(--vk-color-muted);">Belum ada data untuk ${escapeHtml(kindLabel)}.</span>
</div>`;
}

function renderBarChart(spec: ChartSpec, skin: ChartSkin): string {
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
      return `<div class="vk-bar vk-tooltip" tabindex="0" data-tooltip="${tip}" data-value="${fmtNum(p.value)}" style="--v:${pct};background-color:${seriesToken(idx)};border-radius:${skin.barRadius};"></div>`;
    })
    .join("");

  const axisCols = points
    .map((p) => {
      const valText = escapeHtml(formatValueWithUnit(p.value, spec.unit));
      return `<div class="vk-chart-axis-item" style="text-align:center;min-width:0;">
  <span style="display:block;font-size:var(--vk-text-xs);color:var(--vk-color-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(p.label)}</span>
  <span style="display:block;font-family:${skin.valueFont};font-size:var(--vk-text-xs);font-weight:600;color:var(--vk-color-text);">${valText}</span>
</div>`;
    })
    .join("");

  return `<div class="vk-chart vk-chart-bar" role="img" aria-label="${aria}" style="border-radius:${skin.cardRadius};gap:var(--vk-space-2, 8px);">${bars}</div>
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

function buildLinePath(coords: readonly PlotCoord[], skin: ChartSkin): string {
  if (coords.length === 0) return "";
  const first = coords[0]!;
  if (coords.length === 1) {
    return `M${fmtCoord(first.x - 10)} ${fmtCoord(first.y)} L${fmtCoord(first.x + 10)} ${fmtCoord(first.y)}`;
  }

  const parts: string[] = [`M${fmtCoord(first.x)} ${fmtCoord(first.y)}`];

  if (skin.steppedLine) {
    for (let i = 1; i < coords.length; i += 1) {
      const prev = coords[i - 1]!;
      const curr = coords[i]!;
      const midX = (prev.x + curr.x) / 2;
      parts.push(`H${fmtCoord(midX)} V${fmtCoord(curr.y)} H${fmtCoord(curr.x)}`);
    }
    return parts.join(" ");
  }

  if (skin.smoothLine && coords.length >= 2) {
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

function renderPointMarkers(
  coords: readonly PlotCoord[],
  skin: ChartSkin,
  size: number,
): string {
  if (skin.squareMarkers) {
    const side = size * 2;
    return coords
      .map(
        (c) =>
          `<rect x="${fmtCoord(c.x - size)}" y="${fmtCoord(c.y - size)}" width="${fmtCoord(side)}" height="${fmtCoord(side)}" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.5"/>`,
      )
      .join("");
  }

  return coords
    .map(
      (c) =>
        `<circle cx="${fmtCoord(c.x)}" cy="${fmtCoord(c.y)}" r="${fmtCoord(size)}" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.5"/>`,
    )
    .join("");
}

function renderLineChart(spec: ChartSpec, skin: ChartSkin): string {
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("grafik garis");
  }

  const coords = mapPlotCoords(points, 14, 266, 14, 92);
  const linePath = buildLinePath(coords, skin);
  const areaPath = buildAreaPath(linePath, coords, 102);
  const aria = escapeHtml(buildAriaSummary(spec, points));

  const gridLines = [20, 56, 92]
    .map(
      (y) =>
        `<line x1="8" y1="${y}" x2="272" y2="${y}" stroke="var(--vk-color-border)" stroke-width="1"/>`,
    )
    .join("");

  const markers = renderPointMarkers(coords, skin, 3.5);

  const axisBadges = points
    .map((p) => {
      const tip = escapeHtml(
        `${p.label}: ${formatValueWithUnit(p.value, spec.unit)}`,
      );
      return `<span class="vk-tooltip vk-chart-point-chip" tabindex="0" data-tooltip="${tip}" style="display:inline-flex;flex-direction:column;align-items:center;padding:2px var(--vk-space-1, 4px);border-radius:var(--vk-radius-sm);font-size:var(--vk-text-xs);color:var(--vk-color-muted);cursor:pointer;">
  <span>${escapeHtml(p.label)}</span>
  <strong style="font-family:${skin.valueFont};font-weight:600;color:var(--vk-color-text);">${escapeHtml(fmtNum(p.value))}</strong>
</span>`;
    })
    .join("");

  return `<div class="vk-chart-line-wrap" style="background-color:var(--vk-color-surface-alt);border:1px solid var(--vk-color-border);border-radius:${skin.cardRadius};padding:var(--vk-space-2, 8px);">
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 112" width="280" height="112" role="img" aria-label="${aria}" style="display:block;width:100%;height:auto;">
    <g opacity="0.45">${gridLines}</g>
    <path d="${areaPath}" fill="var(--vk-chart-1)" opacity="0.16" stroke="none"/>
    <path d="${linePath}" fill="none" stroke="var(--vk-chart-1)" stroke-width="${skin.strokeWidth}" stroke-linecap="${skin.lineCap}" stroke-linejoin="${skin.lineJoin}"/>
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

function renderDonutChart(spec: ChartSpec, skin: ChartSkin): string {
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("grafik donat");
  }

  const total = points.reduce((acc, p) => acc + p.value, 0);
  const positivePoints = points.filter((p) => p.value > 0);
  const aria = escapeHtml(buildAriaSummary(spec, points));

  let segmentsSvg = "";
  if (total <= 0 || positivePoints.length === 0) {
    segmentsSvg = `<circle cx="60" cy="60" r="42" fill="none" stroke="var(--vk-color-border)" stroke-width="18"/>`;
  } else if (positivePoints.length === 1) {
    const firstIdx = points.indexOf(positivePoints[0]!);
    segmentsSvg = `<circle cx="60" cy="60" r="42" fill="none" stroke="${seriesToken(firstIdx)}" stroke-width="20"/>`;
  } else {
    let cursor = -Math.PI / 2;
    const paths: string[] = [];
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i]!;
      if (p.value <= 0) continue;
      const sweep = (p.value / total) * Math.PI * 2;
      const nextAngle = cursor + sweep;
      const d = buildAnnulusSectorPath(60, 60, 52, 32, cursor, nextAngle);
      // Surface-colored stroke separates every slice, including wrap-around from last slice back to slice 1.
      paths.push(
        `<path d="${d}" fill="${seriesToken(i)}" stroke="var(--vk-color-surface)" stroke-width="2" stroke-linejoin="${skin.lineJoin}"/>`,
      );
      cursor = nextAngle;
    }
    segmentsSvg = paths.join("");
  }

  const legendItems = points
    .map((p, idx) => {
      const share = total > 0 ? Math.round((p.value / total) * 100) : 0;
      const valText = escapeHtml(formatValueWithUnit(p.value, spec.unit));
      return `<li style="display:flex;align-items:center;justify-content:space-between;gap:var(--vk-space-2, 8px);font-size:var(--vk-text-xs);">
  <span style="display:inline-flex;align-items:center;gap:var(--vk-space-2, 8px);color:var(--vk-color-text);">
    <span aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:${skin.variant === "pixel" || skin.variant === "brutal" ? "0px" : "999px"};background-color:${seriesToken(idx)};flex-shrink:0;"></span>
    <span>${escapeHtml(p.label)}</span>
  </span>
  <span style="font-family:${skin.valueFont};font-weight:600;color:var(--vk-color-muted);">${valText} (${share}%)</span>
</li>`;
    })
    .join("");

  const totalLabel = escapeHtml(fmtNum(total));
  const unitLabel = spec.unit?.trim() ? escapeHtml(spec.unit.trim()) : "total";

  return `<div class="vk-chart-donut" style="display:flex;flex-wrap:wrap;align-items:center;gap:var(--vk-space-4, 16px);">
  <div class="vk-chart-donut-wrap" style="position:relative;width:120px;height:120px;flex-shrink:0;">
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="${aria}" style="display:block;width:120px;height:120px;">
      ${segmentsSvg}
    </svg>
    <div class="vk-chart-donut-center" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;pointer-events:none;text-align:center;">
      <strong style="font-family:${skin.valueFont};font-size:var(--vk-text-md);font-weight:700;line-height:1.1;color:var(--vk-color-text);">${totalLabel}</strong>
      <small style="font-size:var(--vk-text-xs);color:var(--vk-color-muted);">${unitLabel}</small>
    </div>
  </div>
  <ul class="vk-chart-legend" style="list-style:none;margin:0;padding:0;flex:1;min-width:140px;display:flex;flex-direction:column;gap:var(--vk-space-2, 8px);">
    ${legendItems}
  </ul>
</div>`;
}

function renderSparkChart(spec: ChartSpec, skin: ChartSkin): string {
  const points = normalizePoints(spec.points);
  if (points.length === 0) {
    return renderEmptyState("sparkline");
  }

  const coords = mapPlotCoords(points, 6, 134, 6, 36);
  const linePath = buildLinePath(coords, skin);
  const areaPath = buildAreaPath(linePath, coords, 40);
  const lastCoord = coords[coords.length - 1]!;
  const firstPoint = points[0]!;
  const lastPoint = points[points.length - 1]!;
  const delta = lastPoint.value - firstPoint.value;
  const deltaPrefix = delta > 0 ? "+" : "";
  const deltaText = `${deltaPrefix}${fmtNum(delta)}`;
  const aria = escapeHtml(buildAriaSummary(spec, points));

  const endMarker = skin.squareMarkers
    ? `<rect x="${fmtCoord(lastCoord.x - 3)}" y="${fmtCoord(lastCoord.y - 3)}" width="6" height="6" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.5"/>`
    : `<circle cx="${fmtCoord(lastCoord.x)}" cy="${fmtCoord(lastCoord.y)}" r="3.5" fill="var(--vk-chart-1)" stroke="var(--vk-color-surface)" stroke-width="1.5"/>`;

  return `<div class="vk-chart-spark" style="display:flex;align-items:center;justify-content:space-between;gap:var(--vk-space-3, 12px);">
  <div style="display:flex;flex-direction:column;gap:2px;min-width:0;">
    <strong style="font-family:${skin.valueFont};font-size:var(--vk-text-xl);font-weight:700;line-height:1.1;color:var(--vk-color-text);">${escapeHtml(formatValueWithUnit(lastPoint.value, spec.unit))}</strong>
    <span style="font-size:var(--vk-text-xs);color:var(--vk-color-muted);">${escapeHtml(lastPoint.label)} (${escapeHtml(deltaText)} dari ${escapeHtml(firstPoint.label)})</span>
  </div>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 44" width="140" height="44" role="img" aria-label="${aria}" style="flex-shrink:0;width:140px;height:44px;">
    <path d="${areaPath}" fill="var(--vk-chart-1)" opacity="0.16" stroke="none"/>
    <path d="${linePath}" fill="none" stroke="var(--vk-chart-1)" stroke-width="${skin.strokeWidth}" stroke-linecap="${skin.lineCap}" stroke-linejoin="${skin.lineJoin}"/>
    ${endMarker}
  </svg>
</div>`;
}

function renderProgressChart(spec: ChartSpec, skin: ChartSkin): string {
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

  const rows = points
    .map((p, idx) => {
      const pct = clampPercent((p.value / scaleMax) * 100);
      const valText = escapeHtml(formatValueWithUnit(p.value, spec.unit));
      const rowAria = escapeHtml(`${p.label}: ${formatValueWithUnit(p.value, spec.unit)}`);
      return `<div class="vk-chart-progress-item" style="display:flex;flex-direction:column;gap:var(--vk-space-1, 4px);">
  <div style="display:flex;align-items:center;justify-content:space-between;gap:var(--vk-space-2, 8px);font-size:var(--vk-text-xs);">
    <span style="display:inline-flex;align-items:center;gap:var(--vk-space-2, 8px);color:var(--vk-color-text);font-weight:500;">
      <span aria-hidden="true" style="display:inline-block;width:8px;height:8px;border-radius:${skin.variant === "pixel" || skin.variant === "brutal" ? "0px" : "999px"};background-color:${seriesToken(idx)};flex-shrink:0;"></span>
      <span>${escapeHtml(p.label)}</span>
    </span>
    <span style="font-family:${skin.valueFont};font-weight:600;color:var(--vk-color-text);">${valText}</span>
  </div>
  <div class="vk-progress" role="progressbar" aria-valuenow="${fmtNum(p.value)}" aria-valuemin="0" aria-valuemax="${fmtNum(scaleMax)}" aria-label="${rowAria}" style="--v:${pct};border-radius:${skin.progressRadius};"></div>
</div>`;
    })
    .join("");

  return `<div class="vk-chart-progress" role="group" aria-label="${escapeHtml(buildAriaSummary(spec, points))}" style="display:flex;flex-direction:column;gap:var(--vk-space-3, 12px);">${rows}</div>`;
}

export function renderChart(
  kind: ChartKind,
  spec: ChartSpec,
  slug: string,
): string {
  const kit = resolveStyleKit(slug);
  const skin = resolveChartSkin(kit);

  let bodyHtml: string;
  switch (kind) {
    case "bar":
      bodyHtml = renderBarChart(spec, skin);
      break;
    case "line":
      bodyHtml = renderLineChart(spec, skin);
      break;
    case "donut":
      bodyHtml = renderDonutChart(spec, skin);
      break;
    case "spark":
      bodyHtml = renderSparkChart(spec, skin);
      break;
    case "progress":
      bodyHtml = renderProgressChart(spec, skin);
      break;
  }

  return wrapChartCard(kind, spec, skin, kit.slug, bodyHtml);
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
