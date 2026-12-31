import { describe, expect, it } from "vitest";
import { validateFeatureForm } from "@/core/structure-validator";
import { MAX_TASKS_PER_PROJECT } from "@/db/repositories/tasks/shared";
import {
  CANVAS_LOD_ZOOM_THRESHOLD,
  INITIAL_SSR_PRE_RENDERED_FRAMES,
  MAX_ACTIVE_CANVAS_IFRAMES,
  selectActiveIframeKeys,
  shouldUseCanvasLod,
} from "@/design/canvas-scale";
import {
  linkTasksToDesignSchema,
  MAX_DESIGN_PAGE_PATTERNS,
  MAX_DESIGN_PAGES_BOTH,
  MAX_DESIGN_PAGES_MOBILE,
  MAX_DESIGN_PAGES_WEB,
} from "@/lib/schemas/design";
import {
  MAX_MAIN_FEATURES,
  MAX_PROJECT_PHASES,
  MAX_SUB_FEATURES_PER_FEATURE,
  saveStructureSchema,
} from "@/lib/schemas/structure";
import { TASK_KEY_REGEX } from "@/lib/schemas/task";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function buildFeature(idx: number, phase = 1, subCount = 1) {
  return {
    key: `fitur-${idx}`,
    title: `Fitur ${idx}`,
    description: `Deskripsi fitur ${idx}`,
    phase,
    priority: "medium" as const,
    constraints: phase === 1 ? [`Batasan fitur ${idx}`] : [],
    non_goals: phase === 1 ? [`Bukan lingkup fitur ${idx}`] : [],
    sub_features: Array.from({ length: subCount }, (_, sIdx) => ({
      key: `fitur-${idx}-sub-${sIdx + 1}`,
      title: `Sub ${sIdx + 1}`,
      description: `Deskripsi sub ${sIdx + 1}`,
    })),
  };
}

describe("Large-scale quotas and canvas scaling helpers", () => {
  it("sets raised sweet-spot quotas across structure, tasks, and DesignKit pages", () => {
    expect(MAX_MAIN_FEATURES).toBe(24);
    expect(MAX_SUB_FEATURES_PER_FEATURE).toBe(12);
    expect(MAX_PROJECT_PHASES).toBe(6);
    expect(MAX_TASKS_PER_PROJECT).toBe(1_000);
    expect(MAX_DESIGN_PAGES_WEB).toBe(60);
    expect(MAX_DESIGN_PAGES_MOBILE).toBe(40);
    expect(MAX_DESIGN_PAGES_BOTH).toBe(80);
    expect(MAX_DESIGN_PAGE_PATTERNS).toBe(80);
    expect(INITIAL_SSR_PRE_RENDERED_FRAMES).toBe(8);
    expect(MAX_ACTIVE_CANVAS_IFRAMES).toBe(8);
    expect(CANVAS_LOD_ZOOM_THRESHOLD).toBe(0.3);
  });

  it("supports task keys from T-001 through T-9999", () => {
    expect(TASK_KEY_REGEX.test("T-001")).toBe(true);
    expect(TASK_KEY_REGEX.test("T-999")).toBe(true);
    expect(TASK_KEY_REGEX.test("T-1000")).toBe(true);
    expect(TASK_KEY_REGEX.test("T-9999")).toBe(true);
    expect(TASK_KEY_REGEX.test("T-01")).toBe(false);
    expect(TASK_KEY_REGEX.test("T-10000")).toBe(false);
    expect(
      linkTasksToDesignSchema.safeParse({
        project_id: VALID_UUID,
        links: [{ task_key: "T-1000", design_page_key: "home-page" }],
      }).success,
    ).toBe(true);
    expect(
      linkTasksToDesignSchema.safeParse({
        project_id: VALID_UUID,
        links: [{ task_key: "T-10000", design_page_key: "home-page" }],
      }).success,
    ).toBe(false);
  });

  it("accepts 24 features, 12 sub-features, and phase 6, rejecting values above them", () => {
    const features24 = Array.from({ length: 24 }, (_, idx) =>
      buildFeature(idx + 1, idx === 0 ? 1 : idx === 23 ? 6 : 2, idx === 0 ? 12 : 1),
    );
    expect(
      saveStructureSchema.safeParse({ project_id: VALID_UUID, features: features24 }).success,
    ).toBe(true);

    const features25 = [...features24, buildFeature(25, 2)];
    expect(
      saveStructureSchema.safeParse({ project_id: VALID_UUID, features: features25 }).success,
    ).toBe(false);

    const tooManySubs = [buildFeature(1, 1, 13), buildFeature(2, 2), buildFeature(3, 3)];
    expect(
      saveStructureSchema.safeParse({ project_id: VALID_UUID, features: tooManySubs }).success,
    ).toBe(false);

    const badPhase = [buildFeature(1, 1), buildFeature(2, 7), buildFeature(3, 2)];
    expect(
      saveStructureSchema.safeParse({ project_id: VALID_UUID, features: badPhase }).success,
    ).toBe(false);

    expect(
      validateFeatureForm({
        title: "Ekspansi Modul",
        description: "Deskripsi fitur ekspansi fase 6.",
        phase: 6,
        priority: "low",
        sub_features: Array.from({ length: 12 }, (_, idx) => ({
          title: `Sub ${idx + 1}`,
          description: "",
        })),
      }).valid,
    ).toBe(true);

    expect(
      validateFeatureForm({
        title: "Ekspansi Berlebih",
        description: "Deskripsi fitur fase 7 tidak valid.",
        phase: 7,
        priority: "low",
        sub_features: [{ title: "Sub 1", description: "" }],
      }).valid,
    ).toBe(false);
  });

  it("switches to LOD overview strictly below zoom threshold 0.3", () => {
    expect(shouldUseCanvasLod(0.25)).toBe(true);
    expect(shouldUseCanvasLod(0.299)).toBe(true);
    expect(shouldUseCanvasLod(0.3)).toBe(false);
    expect(shouldUseCanvasLod(1)).toBe(false);
    expect(shouldUseCanvasLod(Number.NaN)).toBe(false);
  });

  it("caps active canvas iframes with LRU preference and keeps selectedPageKey mounted", () => {
    const visibleKeys = Array.from({ length: 12 }, (_, i) => `p-${i + 1}`);
    const inViewKeys = new Set(visibleKeys);
    const active = selectActiveIframeKeys({
      visibleKeys,
      inViewKeys,
      selectedPageKey: "p-1",
      recentOrder: ["p-2", "p-5", "p-6", "p-7", "p-8", "p-9", "p-10", "p-11"],
      maxActive: MAX_ACTIVE_CANVAS_IFRAMES,
    });
    expect(active.size).toBe(8);
    expect(active.has("p-1")).toBe(true);
    expect(active.has("p-11")).toBe(true);
    expect(active.has("p-5")).toBe(true);
    expect(active.has("p-2")).toBe(false);
  });
});
