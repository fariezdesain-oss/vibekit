import { describe, expect, it } from "vitest";
import { validateStructureInput } from "@/core/structure-validator";
import { saveStructureSchema } from "@/lib/schemas/structure";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

function makeFeature(idx: number, phase = 1) {
  return {
    key: `fitur-${idx}`,
    title: `Fitur ${idx}`,
    description: `Deskripsi singkat fitur ${idx}.`,
    phase,
    priority: "high" as const,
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
  it("accepts valid 3..12 features with phase 1 present and unique kebab-case keys", () => {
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
      features: [makeFeature(1, 5), makeFeature(2, 1), makeFeature(3, 2)],
    });
    expect(badPhase.success).toBe(false);
  });
});

