import { describe, expect, it } from "vitest";
import { validateDesignPlan } from "@/core/design-plan-validator";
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

  it("rejects duplicate keys, unknown feature_keys, uncovered phase 1 features, and >10 mobile pages", () => {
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

    const mobileTooMany = Array.from({ length: 11 }, (_, idx) =>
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

