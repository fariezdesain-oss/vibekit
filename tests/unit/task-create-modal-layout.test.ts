import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const modalPath = path.resolve(
  process.cwd(),
  "src/components/kanban/TaskCreateModal.tsx",
);
const featureModalPath = path.resolve(
  process.cwd(),
  "src/components/mindmap/FeatureCreateModal.tsx",
);

describe("TaskCreateModal responsive & PWA layout contract", () => {
  const source = readFileSync(modalPath, "utf8");

  it("bounds modal height to dynamic viewport with scrollable body and sticky chrome", () => {
    expect(source).toContain("100dvh");
    expect(source).toContain("90dvh");
    expect(source).toContain("p-0 sm:p-0");
    expect(source).toContain("overflow-y-auto");
    expect(source).toContain("overscroll-contain");
    expect(source).toContain("shrink-0");
  });

  it("keeps close and submit actions reachable with safe-area padding and 44px touch targets", () => {
    expect(source).toContain("env(safe-area-inset-top)");
    expect(source).toContain("env(safe-area-inset-bottom)");
    expect(source).toContain("min-h-[44px]");
    expect(source).toContain("e.target === e.currentTarget");
    expect(source).toContain('document.body.style.overflow = "hidden"');
  });

  it("uses explicit label associations and places error alert in the sticky footer", () => {
    expect(source).toContain('htmlFor="manual-task-title"');
    expect(source).toContain('htmlFor="manual-task-description"');
    expect(source).toContain('htmlFor="manual-task-feature"');
    expect(source).toContain('htmlFor="manual-task-phase"');
    expect(source).toContain('htmlFor="manual-task-priority"');
    expect(source).toContain('role="alert"');
    const footerBoundary = source.indexOf("border-t border-border bg-surface");
    const alertIndex = source.indexOf('role="alert"');
    expect(footerBoundary).toBeGreaterThan(-1);
    expect(alertIndex).toBeGreaterThan(footerBoundary);
  });
});

describe("FeatureCreateModal responsive & PWA layout contract", () => {
  const featureSource = readFileSync(featureModalPath, "utf8");

  it("uses dynamic viewport bounds, sticky footer, safe-area padding, and MAX_SUB_FEATURES_PER_FEATURE label", () => {
    expect(featureSource).toContain("100dvh");
    expect(featureSource).toContain("90dvh");
    expect(featureSource).toContain("p-0 sm:p-0");
    expect(featureSource).toContain("overscroll-contain");
    expect(featureSource).toContain("env(safe-area-inset-top)");
    expect(featureSource).toContain("env(safe-area-inset-bottom)");
    expect(featureSource).toContain('document.body.style.overflow = "hidden"');
    expect(featureSource).toContain("{MAX_SUB_FEATURES_PER_FEATURE}");
    expect(featureSource).not.toContain("}/8)");
    const footerBoundary = featureSource.indexOf(
      "border-t border-border bg-surface",
    );
    const alertIndex = featureSource.indexOf('role="alert"', footerBoundary);
    expect(footerBoundary).toBeGreaterThan(-1);
    expect(alertIndex).toBeGreaterThan(footerBoundary);
  });
});
