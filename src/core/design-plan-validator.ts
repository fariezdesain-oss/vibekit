import type { DesignPlanPageInput, DesignPlatform } from "@/lib/schemas/design";

export type DesignPlanValidationResult =
  | { valid: true }
  | { valid: false; errors: string[] };

export function getMaxDesignPagesForPlatform(platform: DesignPlatform): number {
  return platform === "mobile" ? 10 : 12;
}

export function validateSingleAdditionalDesignPage(
  page: DesignPlanPageInput,
  ctx: {
    platform: DesignPlatform;
    existingKeys: ReadonlySet<string>;
    validFeatureKeys: ReadonlySet<string>;
  },
): DesignPlanValidationResult {
  const errors: string[] = [];
  const maxPages = getMaxDesignPagesForPlatform(ctx.platform);

  if (ctx.existingKeys.size >= maxPages) {
    errors.push(
      `Jumlah halaman untuk platform ${ctx.platform} sudah mencapai batas maksimal (${maxPages} halaman).`,
    );
  }

  if (ctx.existingKeys.has(page.key)) {
    errors.push(`key "${page.key}" sudah digunakan oleh halaman lain pada rencana desain.`);
  }

  page.feature_keys.forEach((fKey, fIdx) => {
    if (!ctx.validFeatureKeys.has(fKey)) {
      errors.push(
        `feature_keys[${fIdx}]: fitur "${fKey}" tidak ditemukan di struktur project.`,
      );
    }
  });

  return errors.length > 0 ? { valid: false, errors } : { valid: true };
}

export function validateDesignPlan(
  pages: readonly DesignPlanPageInput[],
  ctx: {
    platform: DesignPlatform;
    validFeatureKeys: ReadonlySet<string>;
    phase1FeatureKeys: readonly string[];
  },
): DesignPlanValidationResult {
  const errors: string[] = [];
  const maxPages = getMaxDesignPagesForPlatform(ctx.platform);

  if (pages.length < 3 || pages.length > maxPages) {
    errors.push(
      `Jumlah halaman untuk platform ${ctx.platform} harus antara 3 dan ${maxPages} (diterima: ${pages.length}).`,
    );
  }

  const seenKeys = new Set<string>();
  const coveredFeatures = new Set<string>();

  pages.forEach((page, idx) => {
    if (seenKeys.has(page.key)) {
      errors.push(`pages[${idx}].key: key "${page.key}" duplikat dalam rencana.`);
    }
    seenKeys.add(page.key);

    page.feature_keys.forEach((fKey, fIdx) => {
      if (!ctx.validFeatureKeys.has(fKey)) {
        errors.push(
          `pages[${idx}].feature_keys[${fIdx}]: fitur "${fKey}" tidak ditemukan di struktur project.`,
        );
      } else {
        coveredFeatures.add(fKey);
      }
    });
  });

  const missingPhase1 = ctx.phase1FeatureKeys.filter(
    (key) => !coveredFeatures.has(key),
  );
  if (missingPhase1.length > 0) {
    errors.push(
      `Semua fitur Fase 1 wajib tercakup minimal satu halaman. Belum tercakup: ${missingPhase1.join(", ")}.`,
    );
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }
  return { valid: true };
}

