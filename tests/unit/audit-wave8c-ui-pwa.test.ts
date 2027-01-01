import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function readSource(relPath: string): string {
  return readFileSync(path.resolve(process.cwd(), relPath), "utf8");
}

describe("Wave 8C: modals viewport, scroll lock, overscroll, and safe-area", () => {
  const modalFiles = [
    "src/components/design/workspace/DesignReopenRevisionModal.tsx",
    "src/components/templates/TemplatePickerModal.tsx",
    "src/components/design/PageFocusModal.tsx",
    "src/components/design/DesignPickerModal.tsx",
    "src/components/design/workspace/DesignStyleReferenceModal.tsx",
    "src/components/layout/SessionExpiredModal.tsx",
    "src/components/design/DesignReferenceStrip.tsx",
  ];

  for (const relPath of modalFiles) {
    it(`${relPath} uses dvh bounds, overscroll-contain, and body scroll lock`, () => {
      const source = readSource(relPath);
      expect(source).toContain("dvh");
      expect(source).not.toMatch(/max-h-\[\d+vh\]/);
      expect(source).toContain("overscroll-contain");
      expect(source).toContain('document.body.style.overflow = "hidden"');
      expect(source).toContain("document.body.style.overflow = prevOverflow");
    });
  }

  it("DesignReopenRevisionModal keeps p-0 sm:p-0, sticky footer error, safe-area, and 44px close", () => {
    const source = readSource(
      "src/components/design/workspace/DesignReopenRevisionModal.tsx",
    );
    expect(source).toContain("p-0 sm:p-0");
    expect(source).toContain("env(safe-area-inset-top)");
    expect(source).toContain("env(safe-area-inset-bottom)");
    expect(source).toContain("min-h-[44px] min-w-[44px]");
    const footerBoundary = source.indexOf("border-t border-border bg-surface");
    const alertIndex = source.indexOf('role="alert"');
    expect(footerBoundary).toBeGreaterThan(-1);
    expect(alertIndex).toBeGreaterThan(footerBoundary);
  });

  it("TemplatePickerModal closes on backdrop click with sticky header and p-0 sm:p-0", () => {
    const source = readSource("src/components/templates/TemplatePickerModal.tsx");
    expect(source).toContain("e.target === e.currentTarget");
    expect(source).toContain("p-0 sm:p-0");
    expect(source).toContain("env(safe-area-inset-bottom)");
    expect(source).toContain("min-h-[44px] min-w-[44px]");
  });
});

describe("Wave 8C: drawers backdrop, scroll lock, overscroll, and touch targets", () => {
  const drawerFiles = [
    "src/components/kanban/TaskDetailDrawer.tsx",
    "src/components/mindmap/FeatureEditDrawer.tsx",
    "src/components/mindmap/TaskPreviewDrawer.tsx",
    "src/components/prd/PrdRevisionDrawer.tsx",
  ];

  for (const relPath of drawerFiles) {
    it(`${relPath} wraps panel in backdrop click-to-close with scroll lock and 44px close`, () => {
      const source = readSource(relPath);
      expect(source).toContain("fixed inset-0 z-50 flex justify-end bg-black/45");
      expect(source).toContain("e.target === e.currentTarget");
      expect(source).toContain('document.body.style.overflow = "hidden"');
      expect(source).toContain("document.body.style.overflow = prevOverflow");
      expect(source).toContain("overscroll-contain");
      expect(source).toContain("min-h-[44px] min-w-[44px]");
    });
  }

  it("FeatureEditDrawer displays MAX_SUB_FEATURES_PER_FEATURE instead of hardcoded /8", () => {
    const source = readSource("src/components/mindmap/FeatureEditDrawer.tsx");
    expect(source).toContain("{MAX_SUB_FEATURES_PER_FEATURE}");
    expect(source).not.toContain("}/8)");
  });

  it("TaskDetailDrawer places actionError inside sticky footer", () => {
    const source = readSource("src/components/kanban/TaskDetailDrawer.tsx");
    const footerBoundary = source.indexOf("border-t border-border bg-surface");
    const alertIndex = source.indexOf('role="alert"');
    expect(footerBoundary).toBeGreaterThan(-1);
    expect(alertIndex).toBeGreaterThan(footerBoundary);
  });

  it("PrdRevisionDrawer pins error above scroll container with safe-area bottom padding", () => {
    const source = readSource("src/components/prd/PrdRevisionDrawer.tsx");
    const alertIndex = source.indexOf('role="alert"');
    const scrollIndex = source.indexOf("overflow-y-auto overscroll-contain");
    expect(alertIndex).toBeGreaterThan(-1);
    expect(scrollIndex).toBeGreaterThan(alertIndex);
    expect(source).toContain("env(safe-area-inset-bottom)");
  });
});

describe("Wave 8C: showcase, canvas overlays, Kanban DnD, and PWA polish", () => {
  it("StyleShowcaseStage anchors fullscreen dropdown cleanly with safe-area and scroll lock", () => {
    const source = readSource("src/components/design/StyleShowcaseStage.tsx");
    expect(source).toContain("left-0 sm:left-auto sm:right-0");
    expect(source).toContain("env(safe-area-inset-top)");
    expect(source).toContain("env(safe-area-inset-bottom)");
    expect(source).toContain('document.body.style.overflow = "hidden"');
  });

  it("DesignCanvasStage, DesignDummyActionCard, and CommentSidebar protect mobile canvas viewport", () => {
    const canvasSource = readSource(
      "src/components/design/workspace/DesignCanvasStage.tsx",
    );
    expect(canvasSource).toContain("top-[116px] sm:top-3");
    expect(canvasSource).toContain("env(safe-area-inset-top)");
    expect(canvasSource).toContain("env(safe-area-inset-bottom)");

    const dummySource = readSource(
      "src/components/design/workspace/DesignDummyActionCard.tsx",
    );
    expect(dummySource).toContain("max-h-[calc(100%-7.5rem)]");
    expect(dummySource).toContain("overflow-y-auto");
    expect(dummySource).toContain("overscroll-contain");

    const commentSource = readSource("src/components/design/CommentSidebar.tsx");
    expect(commentSource).toContain("max-h-[55dvh] lg:max-h-[75dvh]");
    expect(commentSource).toContain("overscroll-contain");
  });

  it("KanbanBoard supports KeyboardSensor and TaskCard drag handle prevents touch scrolling conflicts", () => {
    const boardSource = readSource("src/components/kanban/KanbanBoard.tsx");
    expect(boardSource).toContain("KeyboardSensor");
    expect(boardSource).toContain("useSensor(KeyboardSensor)");

    const cardSource = readSource("src/components/kanban/TaskCard.tsx");
    expect(cardSource).toContain("touch-none");
    expect(cardSource).toContain("min-h-[36px] min-w-[28px]");
  });

  it("FeatureListPanel, DesignSetup, MobileBottomNav, ThemeToggle, and ThemeScript meet Wave 8C PWA rules", () => {
    const featurePanelSource = readSource(
      "src/components/mindmap/FeatureListPanel.tsx",
    );
    expect(featurePanelSource).toContain('document.body.style.overflow = "hidden"');
    expect(featurePanelSource).toContain("trapDialogTabKey");
    expect(featurePanelSource).toContain("min-h-[44px] min-w-[44px]");
    expect(featurePanelSource).toContain("overscroll-contain");
    expect(featurePanelSource).toContain("env(safe-area-inset-bottom)");

    const designSetupSource = readSource("src/components/design/DesignSetup.tsx");
    expect(designSetupSource).toContain("max-w-full min-w-0");

    const mobileNavSource = readSource(
      "src/components/layout/MobileBottomNav.tsx",
    );
    expect(mobileNavSource).toContain('oauthReturn === "1"');
    expect(mobileNavSource).toContain("nextParam.length <= 256");
    expect(mobileNavSource).toContain("encodeURIComponent(nextParam)");

    const themeToggleSource = readSource(
      "src/components/layout/ThemeToggle.tsx",
    );
    expect(themeToggleSource).toContain("syncThemeColorMeta");

    const themeScriptSource = readSource(
      "src/components/layout/ThemeScript.tsx",
    );
    expect(themeScriptSource).toContain('meta[name="theme-color"]');
    expect(themeScriptSource).toContain('el.removeAttribute("media")');
    expect(themeScriptSource).toContain("#0b1020");
    expect(themeScriptSource).toContain("#f6f8fc");
  });
});
