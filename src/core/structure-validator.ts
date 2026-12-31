import {
  MAX_PROJECT_PHASES,
  MAX_SUB_FEATURES_PER_FEATURE,
  type FeatureInput,
  type FeaturePriority,
} from "@/lib/schemas/structure";

export type StructureValidationResult =
  | { valid: true }
  | { valid: false; errors: string[] };

export interface FeatureFormSubInput {
  key?: string;
  title: string;
  description: string;
}

export interface FeatureFormInput {
  title: string;
  description: string;
  phase: number;
  priority: FeaturePriority;
  constraints?: string[];
  non_goals?: string[];
  sub_features: FeatureFormSubInput[];
}

export interface FeatureFormErrors {
  title?: string;
  description?: string;
  phase?: string;
  sub_features?: Record<number, string>;
  general?: string;
}

export function slugifyFeatureKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

export function generateUniqueKey(
  baseText: string,
  usedKeys: Set<string>,
  fallbackPrefix: string,
): string {
  const rawSlug = slugifyFeatureKey(baseText) || slugifyFeatureKey(fallbackPrefix) || "item";
  const trimmedBase = rawSlug.slice(0, 54).replace(/-+$/g, "") || "item";
  const base = trimmedBase.length < 2 ? `${trimmedBase}-fitur` : trimmedBase;
  let candidate = base;
  let counter = 2;
  while (usedKeys.has(candidate)) {
    candidate = `${base}-${counter}`.slice(0, 60);
    counter += 1;
  }
  usedKeys.add(candidate);
  return candidate;
}

export function validateFeatureForm(
  input: FeatureFormInput,
  options?: { requireDescription?: boolean },
): { valid: boolean; errors: FeatureFormErrors } {
  const requireDescription = options?.requireDescription ?? true;
  const errors: FeatureFormErrors = {};

  const title = input.title.trim();
  if (title.length < 2) {
    errors.title = "Judul fitur wajib diisi (minimal 2 karakter).";
  } else if (title.length > 60) {
    errors.title = "Judul fitur maksimal 60 karakter.";
  }

  const description = input.description.trim();
  if (requireDescription && description.length < 5) {
    errors.description = "Deskripsi fitur wajib diisi (minimal 5 karakter).";
  } else if (description.length > 300) {
    errors.description = "Deskripsi fitur maksimal 300 karakter.";
  }

  if (
    !Number.isInteger(input.phase) ||
    input.phase < 1 ||
    input.phase > MAX_PROJECT_PHASES
  ) {
    errors.phase = `Fase harus bernilai 1 sampai ${MAX_PROJECT_PHASES}.`;
  }

  if (input.sub_features.length < 1) {
    errors.general = "Minimal harus ada 1 sub-fitur.";
  } else if (input.sub_features.length > MAX_SUB_FEATURES_PER_FEATURE) {
    errors.general = `Maksimal ${MAX_SUB_FEATURES_PER_FEATURE} sub-fitur per fitur.`;
  } else {
    const subErrors: Record<number, string> = {};
    input.sub_features.forEach((sub, idx) => {
      const subTitle = sub.title.trim();
      if (subTitle.length < 2) {
        subErrors[idx] = "Judul sub-fitur wajib diisi (minimal 2 karakter).";
      } else if (subTitle.length > 60) {
        subErrors[idx] = "Judul sub-fitur maksimal 60 karakter.";
      } else if (sub.description.trim().length > 300) {
        subErrors[idx] = "Deskripsi sub-fitur maksimal 300 karakter.";
      }
    });
    if (Object.keys(subErrors).length > 0) {
      errors.sub_features = subErrors;
    }
  }

  const valid =
    !errors.title &&
    !errors.description &&
    !errors.phase &&
    !errors.general &&
    !errors.sub_features;

  return { valid, errors };
}

export function buildNewFeatureNode(
  input: FeatureFormInput,
  existingFeatures: FeatureInput[],
): FeatureInput {
  const usedKeys = new Set<string>();
  for (const feature of existingFeatures) {
    usedKeys.add(feature.key);
    for (const sub of feature.sub_features) {
      usedKeys.add(sub.key);
    }
  }

  const featureKey = generateUniqueKey(input.title, usedKeys, "fitur");

  return {
    key: featureKey,
    title: input.title.trim(),
    description: input.description.trim(),
    phase: input.phase,
    priority: input.priority,
    constraints: (input.constraints ?? [])
      .map((item) => item.trim())
      .filter((item) => item.length >= 3)
      .slice(0, 8),
    non_goals: (input.non_goals ?? [])
      .map((item) => item.trim())
      .filter((item) => item.length >= 3)
      .slice(0, 8),
    sub_features: input.sub_features.map((sub, idx) => ({
      key: generateUniqueKey(
        sub.title,
        usedKeys,
        `${featureKey}-sub-${idx + 1}`,
      ),
      title: sub.title.trim(),
      description: sub.description.trim(),
    })),
  };
}

export function canDeleteFeature(
  features: Array<{ phase: number }>,
  index: number,
): { allowed: true } | { allowed: false; reason: string } {
  if (index < 0 || index >= features.length) {
    return { allowed: false, reason: "Fitur tidak ditemukan." };
  }
  if (features.length <= 1) {
    return {
      allowed: false,
      reason: "Minimal harus tersisa 1 fitur utama dalam struktur.",
    };
  }
  const remaining = features.filter((_, i) => i !== index);
  if (!remaining.some((f) => f.phase === 1)) {
    return {
      allowed: false,
      reason:
        "Minimal harus ada 1 fitur pada Fase 1 (Fondasi). Pindahkan fitur lain ke Fase 1 sebelum menghapus fitur ini.",
    };
  }
  return { allowed: true };
}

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

/**
 * Computes removed parent feature keys and removed sub-feature keys on retained parents
 * so orphaned tasks and references can be hard-deleted or unlinked atomically.
 */
export function diffRemovedStructureKeys(
  oldRows: ReadonlyArray<{ id?: string; parentId: string | null; key: string }>,
  nextFeatures: ReadonlyArray<{
    key: string;
    sub_features: ReadonlyArray<{ key: string }>;
  }>,
): {
  removedFeatureKeys: string[];
  removedSubFeatureKeys: string[];
  removedSubFeatureLinks: Array<{ featureKey: string; subFeatureKey: string }>;
} {
  const nextParentKeys = new Set(nextFeatures.map((f) => f.key));
  const nextSubKeys = new Set(
    nextFeatures.flatMap((f) => f.sub_features.map((s) => s.key)),
  );
  const nextSubKeysByParent = new Map<string, Set<string>>(
    nextFeatures.map((f) => [f.key, new Set(f.sub_features.map((s) => s.key))]),
  );
  const parentKeyById = new Map<string, string>();
  const removedFeatureKeys: string[] = [];

  for (const row of oldRows) {
    if (row.parentId === null) {
      if (row.id) {
        parentKeyById.set(row.id, row.key);
      }
      if (!nextParentKeys.has(row.key)) {
        removedFeatureKeys.push(row.key);
      }
    }
  }

  const removedSubFeatureKeys: string[] = [];
  const removedSubFeatureLinks: Array<{
    featureKey: string;
    subFeatureKey: string;
  }> = [];
  for (const row of oldRows) {
    if (row.parentId === null) continue;
    const parentKey = parentKeyById.get(row.parentId);
    if (parentKey && !nextParentKeys.has(parentKey)) {
      continue;
    }
    if (parentKey) {
      const parentSubs = nextSubKeysByParent.get(parentKey);
      if (!parentSubs || !parentSubs.has(row.key)) {
        removedSubFeatureLinks.push({
          featureKey: parentKey,
          subFeatureKey: row.key,
        });
      }
    }
    if (!nextSubKeys.has(row.key)) {
      removedSubFeatureKeys.push(row.key);
    }
  }

  return {
    removedFeatureKeys,
    removedSubFeatureKeys,
    removedSubFeatureLinks,
  };
}

/** Parses newline-separated boundary or non-goal statements into sanitized items. */
export function parseBoundaryLines(
  text: string,
  minLength = 3,
  maxItems = 8,
  maxLength = 200,
): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length >= minLength)
    .slice(0, maxItems)
    .map((line) => line.slice(0, maxLength));
}


