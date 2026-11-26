export type TargetPlatform = "web" | "desktop" | "mobile";
export type StorageMode = "local" | "non_local";
export type TemplateStorageSupport = StorageMode | "both";

export interface TemplateMatchCandidate {
  slug: string;
  sortOrder: number;
  stack: {
    platforms?: TargetPlatform[];
    storage?: TemplateStorageSupport;
  };
}

export interface TemplateFilterCriteria {
  platforms?: TargetPlatform[];
  storageMode?: StorageMode | null;
}

export interface FilteredTemplatesResult<T extends TemplateMatchCandidate> {
  recommended: T[];
  perPlatform: T[];
  others: T[];
  isFiltered: boolean;
}

export const TARGET_PLATFORM_ORDER: readonly TargetPlatform[] = [
  "web",
  "desktop",
  "mobile",
] as const;

const PLATFORM_LABELS: Record<TargetPlatform, { id: string; en: string }> = {
  web: { id: "Website", en: "Website" },
  desktop: { id: "Desktop App", en: "Desktop App" },
  mobile: { id: "Mobile", en: "Mobile" },
};

const STORAGE_LABELS: Record<
  TemplateStorageSupport,
  { id: string; en: string }
> = {
  local: { id: "Lokal", en: "Local" },
  non_local: { id: "Non-Lokal", en: "Non-Local (Cloud)" },
  both: { id: "Lokal & Cloud", en: "Local & Cloud" },
};

/**
 * Normalizes and deduplicates requested target platforms in canonical UI order.
 */
export function normalizePlatforms(
  platforms?: readonly TargetPlatform[] | null,
): TargetPlatform[] {
  if (!platforms || platforms.length === 0) return [];
  const set = new Set<TargetPlatform>(platforms);
  return TARGET_PLATFORM_ORDER.filter((p) => set.has(p));
}

function getTemplatePlatforms(tpl: TemplateMatchCandidate): TargetPlatform[] {
  return tpl.stack.platforms && tpl.stack.platforms.length > 0
    ? tpl.stack.platforms
    : ["web"];
}

function getTemplateStorage(
  tpl: TemplateMatchCandidate,
): TemplateStorageSupport {
  return tpl.stack.storage ?? "non_local";
}

function matchesStorage(
  tplStorage: TemplateStorageSupport,
  requested: StorageMode | null | undefined,
): boolean {
  if (!requested) return true;
  return tplStorage === "both" || tplStorage === requested;
}

/**
 * Checks whether a starter template satisfies all requested platforms and storage mode.
 */
export function isTemplateCompatibleWithCriteria(
  tpl: TemplateMatchCandidate,
  criteria: TemplateFilterCriteria,
): boolean {
  const requestedPlatforms = normalizePlatforms(criteria.platforms);
  const storageOk = matchesStorage(
    getTemplateStorage(tpl),
    criteria.storageMode,
  );
  if (!storageOk) return false;
  if (requestedPlatforms.length === 0) return true;

  const tplPlatforms = getTemplatePlatforms(tpl);
  return requestedPlatforms.every((p) => tplPlatforms.includes(p));
}

/**
 * Filters and ranks starter templates into recommended matches, partial per-platform
 * matches (when the user chooses a multi-platform mix), and remaining fallback options.
 */
export function filterAndSortTemplates<T extends TemplateMatchCandidate>(
  templates: readonly T[],
  criteria: TemplateFilterCriteria,
): FilteredTemplatesResult<T> {
  const requestedPlatforms = normalizePlatforms(criteria.platforms);
  const storageMode = criteria.storageMode ?? null;
  const isFiltered = requestedPlatforms.length > 0 || storageMode !== null;

  const bySortOrder = (a: T, b: T) => a.sortOrder - b.sortOrder;

  if (!isFiltered) {
    return {
      recommended: [...templates].sort(bySortOrder),
      perPlatform: [],
      others: [],
      isFiltered: false,
    };
  }

  const recommended: T[] = [];
  const perPlatform: T[] = [];
  const others: T[] = [];

  for (const tpl of templates) {
    const tplPlatforms = getTemplatePlatforms(tpl);
    const tplStorage = getTemplateStorage(tpl);
    const storageOk = matchesStorage(tplStorage, storageMode);
    const coversAllRequested =
      requestedPlatforms.length === 0 ||
      requestedPlatforms.every((p) => tplPlatforms.includes(p));
    const coversAnyRequested =
      requestedPlatforms.length > 1 &&
      !coversAllRequested &&
      requestedPlatforms.some((p) => tplPlatforms.includes(p));

    if (storageOk && coversAllRequested) {
      recommended.push(tpl);
    } else if (storageOk && coversAnyRequested) {
      perPlatform.push(tpl);
    } else {
      others.push(tpl);
    }
  }

  recommended.sort((a, b) => {
    if (requestedPlatforms.length > 0) {
      const lenDiff =
        getTemplatePlatforms(a).length - getTemplatePlatforms(b).length;
      if (lenDiff !== 0) return lenDiff;
    }
    return a.sortOrder - b.sortOrder;
  });

  perPlatform.sort(bySortOrder);
  others.sort(bySortOrder);

  return {
    recommended,
    perPlatform,
    others,
    isFiltered: true,
  };
}

export function getPlatformLabel(
  platform: TargetPlatform,
  language?: string,
): string {
  const lang = language === "en" ? "en" : "id";
  return PLATFORM_LABELS[platform][lang];
}

export function getStorageLabel(
  storage: TemplateStorageSupport,
  language?: string,
): string {
  const lang = language === "en" ? "en" : "id";
  return STORAGE_LABELS[storage][lang];
}

export function formatTemplateScopeLabel(
  tpl: TemplateMatchCandidate,
  language?: string,
): string {
  const platforms = getTemplatePlatforms(tpl).map((p) =>
    getPlatformLabel(p, language),
  );
  const storage = getStorageLabel(getTemplateStorage(tpl), language);
  return `${platforms.join(" + ")} · ${storage}`;
}

export type ProjectMetadataField =
  | "platforms"
  | "storage_mode"
  | "template_slug";

export interface ProjectMetadataBackfillInput {
  platforms?: TargetPlatform[];
  storageMode?: StorageMode | null;
  templateSlug?: string | null;
}

export interface ProjectMetadataBackfillResult {
  patch: Partial<{
    platforms: TargetPlatform[];
    storageMode: StorageMode;
    templateSlug: string;
  }>;
  filledFields: ProjectMetadataField[];
}

/**
 * Computes a fill-only-when-empty metadata patch so agent-inferred stack details
 * never overwrite explicit selections already made by the user in the UI.
 */
export function computeProjectMetadataBackfill(
  existing: ProjectMetadataBackfillInput,
  incoming: ProjectMetadataBackfillInput,
): ProjectMetadataBackfillResult {
  const patch: ProjectMetadataBackfillResult["patch"] = {};
  const filledFields: ProjectMetadataField[] = [];

  const existingPlatforms = normalizePlatforms(existing.platforms);
  const incomingPlatforms = normalizePlatforms(incoming.platforms);
  if (existingPlatforms.length === 0 && incomingPlatforms.length > 0) {
    patch.platforms = incomingPlatforms;
    filledFields.push("platforms");
  }

  if (existing.storageMode == null && incoming.storageMode != null) {
    patch.storageMode = incoming.storageMode;
    filledFields.push("storage_mode");
  }

  const trimmedSlug = incoming.templateSlug?.trim() ?? "";
  if (!existing.templateSlug && trimmedSlug.length > 0) {
    patch.templateSlug = trimmedSlug;
    filledFields.push("template_slug");
  }

  return { patch, filledFields };
}
