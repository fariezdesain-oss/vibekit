import { resolveDesignPagePlatform } from "@/core/design-state";
import {
  MAX_DESIGN_PAGES_BOTH,
  MAX_DESIGN_PAGES_MOBILE,
  MAX_DESIGN_PAGES_WEB,
  MIN_DESIGN_PAGES,
  type DesignPagePlatform,
  type DesignPlanPageInput,
  type DesignPlatform,
} from "@/lib/schemas/design";

export type DesignPlanValidationResult =
  | { valid: true }
  | { valid: false; errors: string[] };

export function getMaxDesignPagesForPlatform(platform: DesignPlatform): number {
  if (platform === "mobile") return MAX_DESIGN_PAGES_MOBILE;
  if (platform === "both") return MAX_DESIGN_PAGES_BOTH;
  return MAX_DESIGN_PAGES_WEB;
}

function validatePageEntriesCommon(
  pages: readonly DesignPlanPageInput[],
  ctx: {
    platform: DesignPlatform;
    validFeatureKeys: ReadonlySet<string>;
    existingKeys?: ReadonlySet<string>;
    existingCounts?: { web: number; mobile: number; total: number };
    prefixLabel?: string;
  },
): string[] {
  const errors: string[] = [];
  const seenKeys = new Set<string>();
  const prefix = ctx.prefixLabel ?? "pages";

  let webCount = ctx.existingCounts?.web ?? 0;
  let mobileCount = ctx.existingCounts?.mobile ?? 0;

  pages.forEach((page, idx) => {
    const itemPath = pages.length === 1 && !ctx.prefixLabel ? "" : `${prefix}[${idx}].`;

    if (seenKeys.has(page.key)) {
      errors.push(`${itemPath}key: key "${page.key}" duplikat dalam batch.`);
    }
    if (ctx.existingKeys?.has(page.key)) {
      errors.push(
        `${itemPath}key: key "${page.key}" sudah digunakan oleh halaman lain pada rencana desain.`,
      );
    }
    seenKeys.add(page.key);

    if (
      page.platform !== undefined &&
      ctx.platform !== "both" &&
      page.platform !== ctx.platform
    ) {
      errors.push(
        `${itemPath}platform: platform halaman "${page.platform}" tidak cocok dengan platform proyek "${ctx.platform}".`,
      );
    }

    const resolvedPlatform = resolveDesignPagePlatform(page.platform, ctx.platform);
    if (resolvedPlatform === "mobile") {
      mobileCount += 1;
    } else {
      webCount += 1;
    }

    page.feature_keys.forEach((fKey, fIdx) => {
      if (!ctx.validFeatureKeys.has(fKey)) {
        errors.push(
          `${itemPath}feature_keys[${fIdx}]: fitur "${fKey}" tidak ditemukan di struktur project.`,
        );
      }
    });
  });

  const maxTotal = getMaxDesignPagesForPlatform(ctx.platform);
  const nextTotal = webCount + mobileCount;
  if (nextTotal > maxTotal) {
    errors.push(
      `Total halaman untuk platform ${ctx.platform} melebihi batas maksimal ${maxTotal} halaman (akan menjadi: ${nextTotal}).`,
    );
  }
  if (ctx.platform === "both") {
    if (webCount > MAX_DESIGN_PAGES_WEB) {
      errors.push(
        `Jumlah halaman Web pada mode both melebihi batas maksimal ${MAX_DESIGN_PAGES_WEB} halaman (akan menjadi: ${webCount}).`,
      );
    }
    if (mobileCount > MAX_DESIGN_PAGES_MOBILE) {
      errors.push(
        `Jumlah halaman Mobile pada mode both melebihi batas maksimal ${MAX_DESIGN_PAGES_MOBILE} halaman (akan menjadi: ${mobileCount}).`,
      );
    }
  }

  return errors;
}

/**
 * Validates adding 1..20 planned pages to an existing DesignKit project while
 * enforcing unique keys, valid feature links, and per-platform capacity limits.
 */
export function validateAdditionalDesignPagesBatch(
  pages: readonly DesignPlanPageInput[],
  ctx: {
    platform: DesignPlatform;
    existingPages: ReadonlyArray<{
      key: string;
      platform?: DesignPagePlatform | null;
    }>;
    validFeatureKeys: ReadonlySet<string>;
  },
): DesignPlanValidationResult {
  const errors: string[] = [];
  if (pages.length === 0) {
    return { valid: false, errors: ["Minimal 1 halaman harus diberikan."] };
  }

  const existingKeys = new Set<string>();
  let existingWeb = 0;
  let existingMobile = 0;
  for (const existing of ctx.existingPages) {
    existingKeys.add(existing.key);
    const resolved = resolveDesignPagePlatform(existing.platform, ctx.platform);
    if (resolved === "mobile") {
      existingMobile += 1;
    } else {
      existingWeb += 1;
    }
  }

  errors.push(
    ...validatePageEntriesCommon(pages, {
      platform: ctx.platform,
      validFeatureKeys: ctx.validFeatureKeys,
      existingKeys,
      existingCounts: {
        web: existingWeb,
        mobile: existingMobile,
        total: ctx.existingPages.length,
      },
      prefixLabel: "pages",
    }),
  );

  return errors.length > 0 ? { valid: false, errors } : { valid: true };
}

export function validateSingleAdditionalDesignPage(
  page: DesignPlanPageInput,
  ctx: {
    platform: DesignPlatform;
    existingKeys: ReadonlySet<string>;
    validFeatureKeys: ReadonlySet<string>;
    existingPages?: ReadonlyArray<{
      key: string;
      platform?: DesignPagePlatform | null;
    }>;
  },
): DesignPlanValidationResult {
  if (ctx.platform === "both" && !ctx.existingPages) {
    const maxTotal = getMaxDesignPagesForPlatform(ctx.platform);
    const nextTotal = ctx.existingKeys.size + 1;
    if (ctx.existingKeys.has(page.key)) {
      return {
        valid: false,
        errors: [`pages[0].key: key "${page.key}" sudah ada pada rencana desain.`],
      };
    }
    const baseErrors = validatePageEntriesCommon([page], {
      platform: ctx.platform,
      validFeatureKeys: ctx.validFeatureKeys,
      prefixLabel: "pages",
    });
    if (nextTotal > maxTotal) {
      baseErrors.push(
        `Total halaman untuk platform ${ctx.platform} melebihi batas maksimal ${maxTotal} halaman (akan menjadi: ${nextTotal}).`,
      );
    }
    return baseErrors.length > 0 ? { valid: false, errors: baseErrors } : { valid: true };
  }
  const existingPages =
    ctx.existingPages ??
    [...ctx.existingKeys].map((key) => ({
      key,
      platform: null as DesignPagePlatform | null,
    }));
  return validateAdditionalDesignPagesBatch([page], {
    platform: ctx.platform,
    existingPages,
    validFeatureKeys: ctx.validFeatureKeys,
  });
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

  if (pages.length < MIN_DESIGN_PAGES) {
    errors.push(
      `Jumlah halaman untuk platform ${ctx.platform} harus antara ${MIN_DESIGN_PAGES} dan ${maxPages} (diterima: ${pages.length}).`,
    );
  }

  errors.push(
    ...validatePageEntriesCommon(pages, {
      platform: ctx.platform,
      validFeatureKeys: ctx.validFeatureKeys,
      prefixLabel: "pages",
    }),
  );

  const coveredFeatures = new Set<string>();
  for (const page of pages) {
    for (const fKey of page.feature_keys) {
      if (ctx.validFeatureKeys.has(fKey)) {
        coveredFeatures.add(fKey);
      }
    }
  }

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
