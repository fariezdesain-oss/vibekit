import { describe, expect, it } from "vitest";
import {
  buildNewFeatureNode,
  canDeleteFeature,
  generateUniqueKey,
  slugifyFeatureKey,
  validateFeatureForm,
  validateStructureInput,
} from "@/core/structure-validator";
import { saveStructureSchema } from "@/lib/schemas/structure";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function makeFeature(idx: number, phase = 1) {
  return {
    key: `fitur-${idx}`,
    title: `Fitur ${idx}`,
    description: `Deskripsi singkat fitur ${idx}.`,
    phase,
    priority: "high" as const,
    constraints:
      phase === 1 ? [`Aturan batas fitur ${idx}.`] : [],
    non_goals:
      phase === 1 ? [`Fitur ${idx} tidak mencakup integrasi eksternal.`] : [],
    sub_features: [
      {
        key: `sub-${idx}-a`,
        title: `Sub ${idx} A`,
        description: `Sub-fitur ${idx} A.`,
      },
    ],
  };
}

describe("Structure Zod schema and validator", () => {
  it("accepts valid 3..24 features with phase 1 present and unique kebab-case keys", () => {
    const input = {
      project_id: VALID_UUID,
      summary: "Ringkasan arsitektur fitur kasir",
      features: [makeFeature(1, 1), makeFeature(2, 2), makeFeature(3, 3)],
    };
    const parsed = saveStructureSchema.safeParse(input);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const validation = validateStructureInput(parsed.data);
    expect(validation.valid).toBe(true);
  });

  it("rejects structure without any phase 1 feature", () => {
    const input = {
      project_id: VALID_UUID,
      features: [makeFeature(1, 2), makeFeature(2, 2), makeFeature(3, 3)],
    };
    const parsed = saveStructureSchema.safeParse(input);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const validation = validateStructureInput(parsed.data);
    expect(validation.valid).toBe(false);
    if (!validation.valid) {
      expect(validation.errors[0]).toContain("Fase 1");
    }
  });

  it("rejects duplicate keys across features and sub_features", () => {
    const f1 = makeFeature(1, 1);
    const f2 = makeFeature(2, 2);
    f2.sub_features[0]!.key = f1.key; // collides with feature key

    const parsed = saveStructureSchema.safeParse({
      project_id: VALID_UUID,
      features: [f1, f2, makeFeature(3, 3)],
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const validation = validateStructureInput(parsed.data);
    expect(validation.valid).toBe(false);
    if (!validation.valid) {
      expect(validation.errors[0]).toContain(f1.key);
    }
  });

  it("rejects fewer than 3 features or invalid phase", () => {
    const tooFew = saveStructureSchema.safeParse({
      project_id: VALID_UUID,
      features: [makeFeature(1, 1), makeFeature(2, 2)],
    });
    expect(tooFew.success).toBe(false);

    const badPhase = saveStructureSchema.safeParse({
      project_id: VALID_UUID,
      features: [makeFeature(1, 7), makeFeature(2, 1), makeFeature(3, 2)],
    });
    expect(badPhase.success).toBe(false);
  });
});

describe("Feature form validation, key generation, and delete guards", () => {
  it("rejects empty or whitespace-only title, description, and sub_features when creating a feature", () => {
    const emptyRes = validateFeatureForm(
      {
        title: "   ",
        description: "",
        phase: 2,
        priority: "medium",
        sub_features: [{ title: "  ", description: "" }],
      },
      { requireDescription: true },
    );

    expect(emptyRes.valid).toBe(false);
    expect(emptyRes.errors.title).toContain("wajib");
    expect(emptyRes.errors.description).toContain("wajib");
    expect(emptyRes.errors.sub_features?.[0]).toContain("wajib");
  });

  it("accepts complete feature form input and builds collision-free kebab-case keys", () => {
    const existing = [
      {
        ...makeFeature(1, 1),
        key: "manajemen-diskon",
        sub_features: [
          { key: "voucher-promo", title: "Voucher Promo", description: "" },
        ],
      },
    ];

    const form = {
      title: "  Manajemen Diskon  ",
      description: "  Mengelola kode kupon dan diskon otomatis saat checkout.  ",
      phase: 2,
      priority: "high" as const,
      sub_features: [
        { title: "  Voucher Promo  ", description: "  Batas kuota harian  " },
      ],
    };

    expect(validateFeatureForm(form, { requireDescription: true }).valid).toBe(
      true,
    );

    const node = buildNewFeatureNode(form, existing);
    expect(node.key).toBe("manajemen-diskon-2");
    expect(node.title).toBe("Manajemen Diskon");
    expect(node.description).toBe(
      "Mengelola kode kupon dan diskon otomatis saat checkout.",
    );
    expect(node.sub_features[0]?.key).toBe("voucher-promo-2");
    expect(node.sub_features[0]?.title).toBe("Voucher Promo");
    expect(node.sub_features[0]?.description).toBe("Batas kuota harian");
  });

  it("generates fallback kebab-case keys even for non-latin symbols", () => {
    const used = new Set(["fitur"]);
    expect(slugifyFeatureKey("!!!")).toBe("");
    expect(generateUniqueKey("!!!", used, "fitur")).toBe("fitur-2");
  });

  it("blocks deleting the last feature or the sole Phase 1 feature, and allows deleting safe features", () => {
    expect(canDeleteFeature([makeFeature(1, 1)], 0).allowed).toBe(false);

    const onePhaseOne = [makeFeature(1, 1), makeFeature(2, 2)];
    const blocked = canDeleteFeature(onePhaseOne, 0);
    expect(blocked.allowed).toBe(false);
    if (!blocked.allowed) {
      expect(blocked.reason).toContain("Fase 1");
    }
    expect(canDeleteFeature(onePhaseOne, 1).allowed).toBe(true);

    const twoPhaseOne = [makeFeature(1, 1), makeFeature(2, 1), makeFeature(3, 2)];
    expect(canDeleteFeature(twoPhaseOne, 0).allowed).toBe(true);
  });
});

