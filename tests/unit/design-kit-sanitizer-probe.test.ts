import { describe, expect, it } from "vitest";
import { sanitizeCssText, sanitizeDesignHtml } from "@/design/sanitize";

describe("DesignKit sanitizer capability probes for Style Kit & Showcase", () => {
  it("inline custom property --v:64% survives sanitizeDesignHtml", () => {
    const raw = `<div class="bar" style="--v: 64%; color: var(--vk-color-text)">64%</div>`;
    const result = sanitizeDesignHtml(raw);

    expect(result.sanitized).toEqual([]);
    expect(result.html).toMatch(/--v:\s*64%/);
  });

  it("input type=range, radio+label tabs, details/summary survive", () => {
    const raw = `
      <div class="tabs">
        <input type="radio" id="tab-1" name="demo-tabs" checked>
        <label for="tab-1">Tab Satu</label>
        <input type="range" min="0" max="100" step="5" value="64">
        <details>
          <summary>Detail Tambahan</summary>
          <p>Konten akordion</p>
        </details>
      </div>
    `;
    const result = sanitizeDesignHtml(raw);

    expect(result.sanitized).toEqual([]);
    expect(result.html).toContain("<input");
    expect(result.html).toContain('type="radio"');
    expect(result.html).toContain('name="demo-tabs"');
    expect(result.html).toContain("checked");
    expect(result.html).toContain("<label");
    expect(result.html).toContain('for="tab-1"');
    expect(result.html).toContain('type="range"');
    expect(result.html).toContain('min="0"');
    expect(result.html).toContain('max="100"');
    expect(result.html).toContain('step="5"');
    expect(result.html).toContain("<details");
    expect(result.html).toContain("<summary");
  });

  it("@keyframes, @media prefers-reduced-motion, steps() and backdrop-filter survive sanitizeCssText", () => {
    const rawCss = `
      @keyframes pulse-step {
        0% { opacity: 0.4; transform: translateY(0); }
        100% { opacity: 1; transform: translateY(-4px); }
      }
      .glass-panel {
        backdrop-filter: blur(12px);
        animation: pulse-step 600ms steps(4, end) infinite;
      }
      @media (prefers-reduced-motion: reduce) {
        .glass-panel {
          animation: none;
        }
      }
    `;
    const counts = new Map<string, number>();
    const css = sanitizeCssText(rawCss, counts);

    expect(counts.size).toBe(0);
    expect(css).toContain("@keyframes");
    expect(css).toContain("prefers-reduced-motion");
    expect(css).toContain("steps(");
    expect(css).toContain("backdrop-filter");
  });

  it("svg path with class and stroke-linecap and local <use href='#...'> survive; external <use>, <text>, <ellipse> are removed", () => {
    const raw = `
      <svg viewBox="0 0 100 100" width="100" height="100">
        <path class="spark-line" d="M 10 80 L 50 20 L 90 40" stroke="#111" stroke-width="2" stroke-linecap="round" fill="none" />
        <use href="#icon-check" />
        <text x="10" y="20">Label</text>
        <ellipse cx="50" cy="50" rx="20" ry="10" />
      </svg>
    `;
    const result = sanitizeDesignHtml(raw);

    expect(result.html).toContain("<svg");
    expect(result.html).toContain("<path");
    expect(result.html).toContain('class="spark-line"');
    expect(result.html).toContain('stroke-linecap="round"');
    expect(result.html).toContain('<use href="#icon-check"');
    expect(result.html).not.toContain("<text");
    expect(result.html).not.toContain("<ellipse");

    const removedMap = new Map(result.sanitized.map((item) => [item.removed, item.count]));
    expect(removedMap.has("<use>")).toBe(false);
    expect(removedMap.get("<text>")).toBe(1);
    expect(removedMap.get("<ellipse>")).toBe(1);
  });
});
