export {};

declare global {
  interface Window {
    __vkPluginsBooted?: Record<string, boolean>;
  }
}

interface ChartSeriesInput {
  name: string;
  data: number[];
  color?: string;
}

interface ChartConfigInput {
  type?: "bar" | "line" | "area" | "donut";
  title?: string;
  labels?: string[];
  series?: ChartSeriesInput[];
}

const SVG_NS = "http://www.w3.org/2000/svg";
const FALLBACK_COLORS = [
  "var(--vk-color-primary, #2563EB)",
  "var(--vk-color-accent, #0EA5E9)",
  "var(--vk-color-success, #15803D)",
  "var(--vk-color-warning, #B45309)",
];
const SAFE_HEX_COLOR_SRC = "#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})";
const SAFE_CHART_COLOR_RE = new RegExp(
  `^(?:${SAFE_HEX_COLOR_SRC}|(?:rgb|hsl)a?\\(\\s*[0-9.%\\s,/-]+\\)|var\\(--vk-[a-z0-9-]+(?:\\s*,\\s*${SAFE_HEX_COLOR_SRC})?\\))$`,
  "i",
);

function resolveSeriesColor(raw: string | undefined, idx: number): string {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (trimmed && SAFE_CHART_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  return FALLBACK_COLORS[idx % FALLBACK_COLORS.length]!;
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

function renderChartWidget(container: HTMLElement): void {
  const raw = container.getAttribute("data-config");
  if (!raw) return;
  let cfg: ChartConfigInput;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    cfg = parsed as ChartConfigInput;
  } catch {
    return;
  }

  const labels = Array.isArray(cfg.labels) ? cfg.labels.map(String) : [];
  const series = Array.isArray(cfg.series)
    ? cfg.series.filter(
        (s) =>
          s &&
          typeof s.name === "string" &&
          Array.isArray(s.data) &&
          s.data.length > 0,
      )
    : [];
  if (series.length === 0) return;

  const chartType = cfg.type ?? "bar";
  container.textContent = "";
  container.style.position = "relative";

  if (cfg.title) {
    const title = document.createElement("div");
    title.textContent = cfg.title;
    title.style.cssText =
      "font-size:14px;font-weight:700;margin-bottom:8px;color:var(--vk-color-text,#0f172a);";
    container.appendChild(title);
  }

  const tooltip = document.createElement("div");
  tooltip.hidden = true;
  tooltip.style.cssText =
    "position:absolute;top:8px;right:8px;padding:4px 8px;border-radius:6px;font-size:12px;font-weight:600;background:var(--vk-color-text,#0f172a);color:var(--vk-color-bg,#ffffff);pointer-events:none;z-index:10;";
  container.appendChild(tooltip);

  const hiddenSeries = new Set<number>();
  const svgWrap = document.createElement("div");
  container.appendChild(svgWrap);

  const legend = document.createElement("div");
  legend.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;";
  container.appendChild(legend);

  const draw = () => {
    svgWrap.textContent = "";
    const width = 460;
    const height = 200;
    const padL = 36;
    const padR = 16;
    const padT = 16;
    const padB = 28;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-label": cfg.title || "Grafik data",
      style: "width:100%;height:auto;display:block;",
    });

    if (chartType === "donut") {
      const s0 = series[0]!;
      const total =
        s0.data.reduce(
          (a, b, idx) =>
            hiddenSeries.has(idx) ? a : a + Math.max(0, Number(b) || 0),
          0,
        ) || 1;
      const cx = width / 2;
      const cy = height / 2;
      const r = 64;
      const circ = 2 * Math.PI * r;
      let offset = 0;

      s0.data.forEach((rawVal, idx) => {
        if (hiddenSeries.has(idx)) return;
        const val = Math.max(0, Number(rawVal) || 0);
        const segLen = (val / total) * circ;
        const color = FALLBACK_COLORS[idx % FALLBACK_COLORS.length]!;
        const label = labels[idx] ?? `Item ${idx + 1}`;
        const circle = svgEl("circle", {
          cx,
          cy,
          r,
          fill: "none",
          stroke: color,
          "stroke-width": 22,
          "stroke-dasharray": `${segLen} ${circ}`,
          "stroke-dashoffset": -offset,
          transform: `rotate(-90 ${cx} ${cy})`,
          tabindex: 0,
          role: "graphics-symbol",
          "aria-label": `${label}: ${val}`,
          style: "cursor:pointer;",
        });
        const showTip = () => {
          tooltip.textContent = `${label}: ${val}`;
          tooltip.hidden = false;
        };
        const hideTip = () => {
          tooltip.hidden = true;
        };
        circle.addEventListener("mouseenter", showTip);
        circle.addEventListener("mouseleave", hideTip);
        circle.addEventListener("focus", showTip);
        circle.addEventListener("blur", hideTip);
        svg.appendChild(circle);
        offset += segLen;
      });
      svgWrap.appendChild(svg);
      return;
    }

    const activeSeries = series.filter((_, idx) => !hiddenSeries.has(idx));
    const maxVal = Math.max(
      1,
      ...activeSeries.flatMap((s) => s.data.map((v) => Math.max(0, Number(v) || 0))),
    );
    const count = Math.max(1, labels.length, ...series.map((s) => s.data.length));

    // Baseline axis
    svg.appendChild(
      svgEl("line", {
        x1: padL,
        y1: padT + innerH,
        x2: padL + innerW,
        y2: padT + innerH,
        stroke: "var(--vk-color-border, #cbd5e1)",
        "stroke-width": 1,
      }),
    );

    if (chartType === "bar") {
      const slotW = innerW / count;
      const barW = Math.max(6, (slotW * 0.72) / Math.max(1, activeSeries.length));
      series.forEach((s, sIdx) => {
        if (hiddenSeries.has(sIdx)) return;
        const activeIdx = series
          .slice(0, sIdx)
          .filter((_, i) => !hiddenSeries.has(i)).length;
        const color = resolveSeriesColor(s.color, sIdx);
        s.data.forEach((rawVal, i) => {
          const val = Math.max(0, Number(rawVal) || 0);
          const rawH = (val / maxVal) * innerH;
          const barH = val > 0 ? Math.max(2, rawH) : 0;
          const x = padL + i * slotW + slotW * 0.14 + activeIdx * barW;
          const y = padT + innerH - barH;
          const lbl = labels[i] ?? `#${i + 1}`;
          const rect = svgEl("rect", {
            x: x.toFixed(1),
            y: y.toFixed(1),
            width: Math.max(4, barW - 2).toFixed(1),
            height: barH.toFixed(1),
            rx: 4,
            fill: color,
            tabindex: 0,
            role: "graphics-symbol",
            "aria-label": `${s.name} (${lbl}): ${val}`,
            style: "cursor:pointer;",
          });
          const showTip = () => {
            tooltip.textContent = `${s.name} (${lbl}): ${val}`;
            tooltip.hidden = false;
          };
          const hideTip = () => {
            tooltip.hidden = true;
          };
          rect.addEventListener("mouseenter", showTip);
          rect.addEventListener("mouseleave", hideTip);
          rect.addEventListener("focus", showTip);
          rect.addEventListener("blur", hideTip);
          svg.appendChild(rect);
        });
      });
    } else {
      series.forEach((s, sIdx) => {
        if (hiddenSeries.has(sIdx)) return;
        const color = resolveSeriesColor(s.color, sIdx);
        const pts: Array<{ x: number; y: number; val: number; lbl: string }> = [];
        s.data.forEach((rawVal, i) => {
          const val = Math.max(0, Number(rawVal) || 0);
          const x =
            count === 1
              ? padL + innerW / 2
              : padL + (i / (count - 1)) * innerW;
          const y = padT + innerH - (val / maxVal) * innerH;
          pts.push({ x, y, val, lbl: labels[i] ?? `#${i + 1}` });
        });
        if (chartType === "area" && pts.length > 1) {
          const areaPath = [
            `M ${pts[0]!.x.toFixed(1)} ${(padT + innerH).toFixed(1)}`,
            ...pts.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`),
            `L ${pts[pts.length - 1]!.x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`,
          ].join(" ");
          svg.appendChild(
            svgEl("path", {
              d: areaPath,
              fill: color,
              opacity: "0.18",
            }),
          );
        }
        if (pts.length > 0) {
          svg.appendChild(
            svgEl("polyline", {
              fill: "none",
              stroke: color,
              "stroke-width": 2.5,
              points: pts
                .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                .join(" "),
            }),
          );
        }
        pts.forEach((p) => {
          const dot = svgEl("circle", {
            cx: p.x.toFixed(1),
            cy: p.y.toFixed(1),
            r: 4,
            fill: color,
            tabindex: 0,
            role: "graphics-symbol",
            "aria-label": `${s.name} (${p.lbl}): ${p.val}`,
            style: "cursor:pointer;",
          });
          const showTip = () => {
            tooltip.textContent = `${s.name} (${p.lbl}): ${p.val}`;
            tooltip.hidden = false;
          };
          const hideTip = () => {
            tooltip.hidden = true;
          };
          dot.addEventListener("mouseenter", showTip);
          dot.addEventListener("mouseleave", hideTip);
          dot.addEventListener("focus", showTip);
          dot.addEventListener("blur", hideTip);
          svg.appendChild(dot);
        });
      });
    }

    labels.forEach((lbl, i) => {
      const x =
        chartType === "bar"
          ? padL + (i + 0.5) * (innerW / count)
          : count === 1
            ? padL + innerW / 2
            : padL + (i / (count - 1)) * innerW;
      const text = svgEl("text", {
        x: x.toFixed(1),
        y: height - 8,
        "text-anchor": "middle",
        "font-size": 10,
        fill: "var(--vk-color-muted, #64748b)",
      });
      text.textContent = lbl.slice(0, 10);
      svg.appendChild(text);
    });

    svgWrap.appendChild(svg);
  };

  if (chartType === "donut") {
    const donutData = series[0]?.data ?? [];
    donutData.forEach((_, idx) => {
      const lbl = labels[idx] ?? `Item ${idx + 1}`;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = lbl;
      btn.setAttribute("aria-pressed", "true");
      btn.style.cssText =
        "padding:4px 8px;font-size:11px;border-radius:6px;border:1px solid var(--vk-color-border,#cbd5e1);background:var(--vk-color-surface,#fff);color:var(--vk-color-text,#0f172a);cursor:pointer;";
      btn.addEventListener("click", () => {
        if (hiddenSeries.has(idx)) hiddenSeries.delete(idx);
        else hiddenSeries.add(idx);
        btn.setAttribute("aria-pressed", hiddenSeries.has(idx) ? "false" : "true");
        btn.style.opacity = hiddenSeries.has(idx) ? "0.45" : "1";
        draw();
      });
      legend.appendChild(btn);
    });
  } else {
    series.forEach((s, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = s.name;
      btn.setAttribute("aria-pressed", "true");
      btn.style.cssText =
        "padding:4px 8px;font-size:11px;border-radius:6px;border:1px solid var(--vk-color-border,#cbd5e1);background:var(--vk-color-surface,#fff);color:var(--vk-color-text,#0f172a);cursor:pointer;";
      btn.addEventListener("click", () => {
        if (hiddenSeries.has(idx)) hiddenSeries.delete(idx);
        else hiddenSeries.add(idx);
        btn.setAttribute("aria-pressed", hiddenSeries.has(idx) ? "false" : "true");
        btn.style.opacity = hiddenSeries.has(idx) ? "0.45" : "1";
        draw();
      });
      legend.appendChild(btn);
    });
  }

  draw();
}

function bootChartsPlugin(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const registry =
    window.__vkPluginsBooted &&
    typeof window.__vkPluginsBooted === "object" &&
    !(window.__vkPluginsBooted instanceof Node)
      ? window.__vkPluginsBooted
      : {};
  window.__vkPluginsBooted = registry;
  if (registry.charts === true) return;
  registry.charts = true;

  const charts = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vk-chart]"),
  );
  for (const el of charts) {
    try {
      renderChartWidget(el);
    } catch {
      // Skip malformed chart widget without blocking sibling charts.
      continue;
    }
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootChartsPlugin, {
    once: true,
  });
} else {
  bootChartsPlugin();
}
