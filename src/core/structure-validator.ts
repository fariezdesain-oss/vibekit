import type { FeatureInput } from "@/lib/schemas/structure";

export type StructureValidationResult =
  | { valid: true }
  | { valid: false; errors: string[] };

export function validateStructureInput(input: {
  features: FeatureInput[];
}): StructureValidationResult {
  const errors: string[] = [];
  const seenKeys = new Set<string>();

  const hasPhase1 = input.features.some((f) => f.phase === 1);
  if (!hasPhase1) {
    errors.push(
      "Minimal satu fitur utama harus berada di Fase 1 sebagai fondasi produk.",
    );
  }

  input.features.forEach((feature, fIdx) => {
    if (seenKeys.has(feature.key)) {
      errors.push(
        `features[${fIdx}].key: key "${feature.key}" duplikat dalam struktur project.`,
      );
    }
    seenKeys.add(feature.key);

    feature.sub_features.forEach((sub, sIdx) => {
      if (seenKeys.has(sub.key)) {
        errors.push(
          `features[${fIdx}].sub_features[${sIdx}].key: key "${sub.key}" duplikat dalam struktur project.`,
        );
      }
      seenKeys.add(sub.key);
    });
  });

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true };
}

