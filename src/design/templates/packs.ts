import { normalizeDesignPluginIds } from "@/design/plugins/registry";
import { sanitizeDesignCss } from "@/design/sanitize";
import {
  designTemplatePackPayloadSchema,
  type DesignColorMode,
  type DesignCustomPalette,
  type DesignCustomTypography,
  type DesignEffectLevel,
  type DesignPlatform,
  type DesignPluginId,
  type DesignRadiusPreset,
  type DesignSandboxMode,
  type DesignTemplatePackPayload,
} from "@/lib/schemas/design";

export const MAX_USER_TEMPLATE_PACKS = 24;

export interface SavedTemplatePackItem {
  id: string;
  source: "user";
  slug: string;
  name: string;
  description: string;
  category: DesignTemplatePackPayload["category"];
  payload: DesignTemplatePackPayload;
  createdAt: string;
  updatedAt: string;
}

export function normalizeTemplatePackSlug(rawInput: string): string {
  const cleaned = rawInput
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned.length >= 2 ? cleaned : "template-kustom";
}

export function parseAndSanitizeTemplatePackJson(raw: unknown):
  | {
      ok: true;
      slug: string;
      payload: DesignTemplatePackPayload;
    }
  | { ok: false; message: string } {
  const parsed = designTemplatePackPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message ??
        "Format JSON Template Pack tidak valid.",
    };
  }

  const val = parsed.data;
  const slug = normalizeTemplatePackSlug(val.slug || val.name);
  const cleanSharedCss = val.sharedCss?.trim()
    ? sanitizeDesignCss(val.sharedCss).css
    : null;
  const cleanPlugins = normalizeDesignPluginIds(val.enabledPlugins);

  return {
    ok: true,
    slug,
    payload: {
      schemaVersion: 1,
      slug,
      name: val.name.trim(),
      description: val.description?.trim() ?? "",
      category: val.category ?? "custom",
      platform: val.platform,
      foundationSlug: val.foundationSlug ?? null,
      uiStyle: val.uiStyle ?? "custom",
      userBrief: val.userBrief?.trim() || undefined,
      customPalette: val.customPalette ?? null,
      typography: val.typography ?? null,
      sharedCss: cleanSharedCss,
      enabledPlugins: cleanPlugins,
      effectLevel: val.effectLevel ?? "balanced",
      radiusPreset: val.radiusPreset ?? "medium",
      colorMode: val.colorMode ?? "light",
      sandboxMode: val.sandboxMode ?? "standard",
      sandboxDependencies: val.sandboxDependencies ?? undefined,
      suggestedPages: val.suggestedPages,
    },
  };
}

export function serializeProjectToTemplatePack(params: {
  name: string;
  description?: string;
  category?: DesignTemplatePackPayload["category"];
  platform?: DesignPlatform;
  foundationSlug?: string | null;
  uiStyle?: string;
  userBrief?: string | null;
  customPalette?: DesignCustomPalette | null;
  typography?: DesignCustomTypography | null;
  sharedCss?: string | null;
  enabledPlugins?: readonly DesignPluginId[];
  effectLevel?: DesignEffectLevel;
  radiusPreset?: DesignRadiusPreset;
  colorMode?: DesignColorMode;
  sandboxMode?: DesignSandboxMode;
  sandboxDependencies?: Readonly<Record<string, string>> | null;
}): DesignTemplatePackPayload {
  const cleanName = params.name.trim().slice(0, 80) || "Template Proyek";
  const slug = normalizeTemplatePackSlug(cleanName);
  const cleanCss = params.sharedCss?.trim()
    ? sanitizeDesignCss(params.sharedCss).css
    : null;

  return {
    schemaVersion: 1,
    slug,
    name: cleanName,
    description: params.description?.trim().slice(0, 300) ?? "",
    category: params.category ?? "custom",
    platform: params.platform,
    foundationSlug: params.foundationSlug ?? null,
    uiStyle:
      (params.uiStyle as DesignTemplatePackPayload["uiStyle"]) ?? "custom",
    userBrief: params.userBrief?.trim().slice(0, 2500) || undefined,
    customPalette: params.customPalette ?? null,
    typography: params.typography ?? null,
    sharedCss: cleanCss,
    enabledPlugins: normalizeDesignPluginIds(params.enabledPlugins),
    effectLevel: params.effectLevel ?? "balanced",
    radiusPreset: params.radiusPreset ?? "medium",
    colorMode: params.colorMode ?? "light",
    sandboxMode: params.sandboxMode ?? "standard",
    sandboxDependencies: params.sandboxDependencies ?? undefined,
  };
}
