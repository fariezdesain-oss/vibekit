import { describe, expect, it } from "vitest";
import {
  getMaxDesignPagesForPlatform,
  validateAdditionalDesignPagesBatch,
  validateDesignPlan,
} from "@/core/design-plan-validator";
import {
  saveDesignPlanSchema,
  type DesignPlanPageInput,
} from "@/lib/schemas/design";
import { buildSmokeDesignPlanPages } from "../../scripts/smoke-design";

function makePage(overrides: Partial<DesignPlanPageInput>): DesignPlanPageInput {
  return {
    key: "halaman-1",
    title: "Halaman Utama",
    purpose: "Menampilkan ringkasan dan aksi utama aplikasi.",
    route: "/",
    feature_keys: ["kasir"],
    sections: ["Header", "Konten Utama"],
    states: ["empty"],
    ...overrides,
  };
}

describe("Design plan validator", () => {
  const validFeatureKeys = new Set(["kasir", "stok", "laporan"]);

  it("accepts valid web plan covering all phase 1 features", () => {
    const res = validateDesignPlan(
      [
        makePage({ key: "layar-kasir", feature_keys: ["kasir"] }),
        makePage({ key: "daftar-stok", route: "/stok", feature_keys: ["stok"] }),
        makePage({ key: "laporan-harian", route: "/laporan", feature_keys: ["laporan"] }),
      ],
      {
        platform: "web",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      },
    );
    expect(res).toEqual({ valid: true });
  });

  it("accepts single-page landing plans (min 1) and enforces 1..60 Web, 1..40 Mobile, and 1..80 Both limits", () => {
    expect(getMaxDesignPagesForPlatform("web")).toBe(60);
    expect(getMaxDesignPagesForPlatform("mobile")).toBe(40);
    expect(getMaxDesignPagesForPlatform("both")).toBe(80);

    const singleLanding = validateDesignPlan(
      [makePage({ key: "landing", route: "/", feature_keys: ["kasir"] })],
      {
        platform: "web",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      },
    );
    expect(singleLanding).toEqual({ valid: true });

    const web60 = Array.from({ length: 60 }, (_, idx) =>
      makePage({ key: `web-${idx + 1}`, route: `/w${idx + 1}`, feature_keys: ["kasir"] }),
    );
    expect(
      validateDesignPlan(web60, {
        platform: "web",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      }),
    ).toEqual({ valid: true });

    const web61 = Array.from({ length: 61 }, (_, idx) =>
      makePage({ key: `web-${idx + 1}`, route: `/w${idx + 1}`, feature_keys: ["kasir"] }),
    );
    expect(
      validateDesignPlan(web61, {
        platform: "web",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      }).valid,
    ).toBe(false);

    const res = validateDesignPlan(
      [
        makePage({ key: "dup", feature_keys: ["stok"] }),
        makePage({ key: "dup", feature_keys: ["tidak-ada"] }),
        makePage({ key: "ok-3", feature_keys: ["laporan"] }),
      ],
      {
        platform: "web",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      },
    );
    expect(res.valid).toBe(false);
    if (!res.valid) {
      expect(res.errors.some((e) => e.includes("duplikat"))).toBe(true);
      expect(res.errors.some((e) => e.includes("tidak-ada"))).toBe(true);
      expect(res.errors.some((e) => e.includes("kasir"))).toBe(true);
    }

    const mobileTooMany = Array.from({ length: 41 }, (_, idx) =>
      makePage({
        key: `screen-${idx + 1}`,
        route: `/s${idx + 1}`,
        feature_keys: ["kasir"],
      }),
    );
    const mobileRes = validateDesignPlan(mobileTooMany, {
      platform: "mobile",
      validFeatureKeys,
      phase1FeatureKeys: ["kasir"],
    });
    expect(mobileRes.valid).toBe(false);
  });

  it("validates mixed Web + Mobile plans in both mode and batch additions via validateAdditionalDesignPagesBatch", () => {
    const bothValid = validateDesignPlan(
      [
        makePage({ key: "web-home", route: "/", platform: "web", feature_keys: ["kasir"] }),
        makePage({ key: "mobile-home", route: "/m", platform: "mobile", feature_keys: ["stok"] }),
      ],
      {
        platform: "both",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      },
    );
    expect(bothValid).toEqual({ valid: true });

    const mismatchedPagePlatform = validateDesignPlan(
      [makePage({ key: "wrong", route: "/", platform: "mobile", feature_keys: ["kasir"] })],
      {
        platform: "web",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      },
    );
    expect(mismatchedPagePlatform.valid).toBe(false);

    const bothWebOverflow = Array.from({ length: 61 }, (_, idx) =>
      makePage({ key: `w-${idx + 1}`, route: `/w${idx + 1}`, platform: "web", feature_keys: ["kasir"] }),
    );
    expect(
      validateDesignPlan(bothWebOverflow, {
        platform: "both",
        validFeatureKeys,
        phase1FeatureKeys: ["kasir"],
      }).valid,
    ).toBe(false);

    const existingPages = Array.from({ length: 39 }, (_, idx) => ({
      key: `mob-${idx + 1}`,
      platform: "mobile" as const,
    }));
    const batchOk = validateAdditionalDesignPagesBatch(
      [
        makePage({ key: "mob-40", route: "/m40", platform: "mobile", feature_keys: ["kasir"] }),
        makePage({ key: "web-1", route: "/w1", platform: "web", feature_keys: ["stok"] }),
      ],
      {
        platform: "both",
        existingPages,
        validFeatureKeys,
      },
    );
    expect(batchOk).toEqual({ valid: true });

    const batchOverflow = validateAdditionalDesignPagesBatch(
      [
        makePage({ key: "mob-40", route: "/m40", platform: "mobile", feature_keys: ["kasir"] }),
        makePage({ key: "mob-41", route: "/m41", platform: "mobile", feature_keys: ["kasir"] }),
      ],
      {
        platform: "both",
        existingPages,
        validFeatureKeys,
      },
    );
    expect(batchOverflow.valid).toBe(false);
  });

  it("distributes up to 8 phase-1 features across smoke plan pages without violating feature_keys max(6)", () => {
    const phase1 = Array.from({ length: 8 }, (_, idx) => `fitur-${idx + 1}`);
    const pages = buildSmokeDesignPlanPages(phase1);
    const parsed = saveDesignPlanSchema.safeParse({
      project_id: "11111111-1111-4111-8111-111111111111",
      pages,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      const validation = validateDesignPlan(parsed.data.pages, {
        platform: "web",
        validFeatureKeys: new Set(phase1),
        phase1FeatureKeys: phase1,
      });
      expect(validation).toEqual({ valid: true });
    }
  });
});

