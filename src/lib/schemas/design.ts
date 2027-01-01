import { z } from "zod";
import {
  DESIGN_BRIEF_MAX_LENGTH,
  MAX_DESIGN_REFERENCE_BYTES,
} from "@/core/design-references";
import {
  CUSTOM_DESIGN_UI_STYLE_SLUG,
  DESIGN_UI_STYLE_SELECTION_SLUGS,
} from "@/design/styles/catalog";
import {
  DESIGN_PLUGIN_IDS,
  type DesignPluginId,
} from "@/design/plugins/registry";
import {
  isCuratedGoogleFont,
  resolveCuratedGoogleFont,
} from "@/design/typography";

export const designPagePlatformSchema = z.enum(["web", "mobile"]);
export type DesignPagePlatform = z.infer<typeof designPagePlatformSchema>;

export const designPlatformSchema = z.enum(["web", "mobile", "both"]);
export const designUiStyleSchema = z.enum(DESIGN_UI_STYLE_SELECTION_SLUGS);
export const designProjectStatusSchema = z.enum([
  "planning",
  "plan_ready",
  "building",
  "done",
]);
export const designPageStatusSchema = z.enum([
  "planned",
  "drafted",
  "revising",
  "approved",
]);
export const designPageStateSchema = z.enum([
  "empty",
  "loading",
  "error",
  "success",
]);
export const designRadiusPresetSchema = z.enum(["sharp", "medium", "round"]);
export const designEffectLevelSchema = z.enum(["calm", "balanced", "expressive"]);
export const designBackgroundPatternToneSchema = z.enum(["neutral", "colored"]);
export const designColorModeSchema = z.enum(["light", "dark"]);
export const designCommentStatusSchema = z.enum(["open", "resolved"]);
export const designPluginIdSchema = z.enum(DESIGN_PLUGIN_IDS);
export const MAX_DESIGN_PLUGINS = 10;
export const designSandboxModeSchema = z.enum(["standard", "open_sandbox"]);
export const MAX_SANDBOX_DEPENDENCIES = 16;
export const MAX_SANDBOX_CODE_CHARS = 204_800;

const FORBIDDEN_SANDBOX_DEP_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

const npmPackageNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(
    /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/,
    "Nama paket npm tidak valid.",
  )
  .refine(
    (v) => !v.includes("..") && !FORBIDDEN_SANDBOX_DEP_KEYS.has(v),
    "Nama paket npm tidak diizinkan.",
  );

const npmPackageVersionSchema = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[0-9A-Za-z.^~-]{1,32}$/, "Versi paket npm tidak valid.")
  .refine(
    (v) => !v.includes("..") && !/^(\*|latest)$/i.test(v),
    "Gunakan versi paket npm spesifik (bukan latest atau *).",
  );

const sandboxDependencyItemSchema = z.object({
  name: npmPackageNameSchema,
  version: npmPackageVersionSchema,
});

export const designSandboxDepsSchema = z
  .preprocess(
    (val) => {
      if (val && typeof val === "object" && !Array.isArray(val)) {
        return Object.entries(val as Record<string, unknown>).map(
          ([name, version]) => ({ name, version }),
        );
      }
      return val;
    },
    z
      .array(sandboxDependencyItemSchema)
      .max(
        MAX_SANDBOX_DEPENDENCIES,
        `Maksimal ${MAX_SANDBOX_DEPENDENCIES} paket dependensi Open Sandbox.`,
      ),
  )
  .transform((items) => {
    const out: Record<string, string> = Object.create(null) as Record<
      string,
      string
    >;
    for (const item of items) {
      out[item.name] = item.version;
    }
    return out;
  })
  .describe(
    'Daftar dependensi npm Open Sandbox sebagai array [{ name, version }] (juga menerima objek legacy { "<pkg>": "<semver>" }).',
  );

export const designSurfaceModeSchema = z.enum([
  "persuade",
  "operate",
  "read",
  "experience",
]);

export const kebabKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Key harus berformat kebab-case unik.");

export const MAX_DESIGN_PATTERN_COMBO = 6;
export const MAX_DESIGN_PAGE_PATTERNS = 80;
export const MIN_DESIGN_PAGES = 1;
export const MAX_DESIGN_PAGES_WEB = 60;
export const MAX_DESIGN_PAGES_MOBILE = 40;
export const MAX_DESIGN_PAGES_BOTH = 80;
export const MAX_ADD_DESIGN_PAGES_BATCH = 20;

const patternSlugSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9-]+$/, "Nama pola latar tidak valid.");

export const designPagePatternEntrySchema = z
  .object({
    pattern: patternSlugSchema,
    tone: designBackgroundPatternToneSchema.optional().default("neutral"),
  })
  .strict();

const hex6Schema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Warna harus format hex 6 digit (#RRGGBB).");

export const designCustomPaletteSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    mode: designColorModeSchema.optional(),
    bg: hex6Schema,
    surface: hex6Schema,
    surfaceAlt: hex6Schema.optional(),
    text: hex6Schema,
    muted: hex6Schema.optional(),
    border: hex6Schema.optional(),
    primary: hex6Schema,
    accent: hex6Schema.optional(),
    success: hex6Schema.optional(),
    warning: hex6Schema.optional(),
    danger: hex6Schema.optional(),
  })
  .strict();

export const MAX_SHARED_DESIGN_CSS_LENGTH = 24_000;

export const curatedFontNameSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .refine((v) => isCuratedGoogleFont(v), {
    message:
      "Nama font harus berasal dari daftar curated Google Fonts DesignKit.",
  })
  .transform((v) => resolveCuratedGoogleFont(v)!.name);

export const designCustomTypographySchema = z
  .object({
    display: curatedFontNameSchema,
    body: curatedFontNameSchema,
    mono: curatedFontNameSchema.optional(),
  })
  .strict();

export type DesignCustomTypography = z.infer<
  typeof designCustomTypographySchema
>;

export const designSharedCssSchema = z
  .string()
  .trim()
  .max(
    MAX_SHARED_DESIGN_CSS_LENGTH,
    `shared_css maksimal ${MAX_SHARED_DESIGN_CSS_LENGTH} karakter.`,
  );

export type DesignCustomPalette = z.infer<typeof designCustomPaletteSchema>;

export const designTokensOverrideSchema = z
  .object({
    primary: hex6Schema.optional(),
    radiusPreset: designRadiusPresetSchema.optional(),
    effectLevel: designEffectLevelSchema.optional(),
    colorMode: designColorModeSchema.optional(),
    customPalette: designCustomPaletteSchema.optional(),
    typography: designCustomTypographySchema.optional(),
    sharedCss: designSharedCssSchema.optional(),
    backgroundPattern: patternSlugSchema.optional(),
    backgroundPatternTone: designBackgroundPatternToneSchema.optional(),
    backgroundPatternCombo: z
      .array(designPagePatternEntrySchema)
      .max(MAX_DESIGN_PATTERN_COMBO)
      .optional(),
    pageBackgroundPatterns: z
      .record(kebabKeySchema, designPagePatternEntrySchema)
      .refine(
        (v) => Object.keys(v).length <= MAX_DESIGN_PAGE_PATTERNS,
        `Maksimal ${MAX_DESIGN_PAGE_PATTERNS} halaman pada pageBackgroundPatterns.`,
      )
      .optional(),
    pageSurfaceModes: z
      .record(kebabKeySchema, designSurfaceModeSchema)
      .refine(
        (v) => Object.keys(v).length <= MAX_DESIGN_PAGE_PATTERNS,
        `Maksimal ${MAX_DESIGN_PAGE_PATTERNS} halaman pada pageSurfaceModes.`,
      )
      .optional(),
    designRead: z.string().trim().min(10).max(300).optional(),
    enabledPlugins: z
      .array(designPluginIdSchema)
      .max(MAX_DESIGN_PLUGINS)
      .optional(),
    templatePackId: kebabKeySchema.optional(),
    sandboxMode: designSandboxModeSchema.optional(),
    sandboxDependencies: designSandboxDepsSchema.optional(),
  })
  .strict();

export const designBriefSchema = z
  .string()
  .trim()
  .max(
    DESIGN_BRIEF_MAX_LENGTH,
    `Arahan desain maksimal ${DESIGN_BRIEF_MAX_LENGTH} karakter.`,
  );

export const designReferenceKindSchema = z.enum(["image", "text", "binary"]);

export const designReferenceMetaSchema = z.object({
  id: z.string().uuid(),
  filename: z.string().trim().min(1).max(120),
  mimeType: z.string().trim().min(1).max(100),
  kind: designReferenceKindSchema,
  sizeBytes: z.number().int().positive().max(MAX_DESIGN_REFERENCE_BYTES),
  createdAt: z.string(),
});

export const startDesignProjectSchema = z.object({
  platform: designPlatformSchema,
  foundation_slug: z.string().trim().min(1).max(80).nullable().optional().default(null),
  ui_style: designUiStyleSchema.default(CUSTOM_DESIGN_UI_STYLE_SLUG),
  tokens_override: designTokensOverrideSchema.nullable().optional(),
  user_brief: designBriefSchema.nullable().optional(),
});

export const pageBackgroundPatternPatchSchema = z
  .object({
    page_key: kebabKeySchema,
    entry: designPagePatternEntrySchema.nullable(),
  })
  .strict();

export type PageBackgroundPatternPatch = z.infer<
  typeof pageBackgroundPatternPatchSchema
>;

export const designTokenClearFlagsSchema = z
  .object({
    primary: z.boolean().optional(),
    customPalette: z.boolean().optional(),
    typography: z.boolean().optional(),
    sharedCss: z.boolean().optional(),
    enabledPlugins: z.boolean().optional(),
    templatePackId: z.boolean().optional(),
    sandboxDependencies: z.boolean().optional(),
    pageBackgroundPatterns: z.boolean().optional(),
  })
  .strict();

export const updateDesignSetupSchema = z
  .object({
    platform: designPlatformSchema.optional(),
    foundation_slug: z.string().trim().min(1).max(80).nullable().optional(),
    ui_style: designUiStyleSchema.optional(),
    tokens_override: designTokensOverrideSchema.nullable().optional(),
    page_background_pattern_patch: pageBackgroundPatternPatchSchema.optional(),
    user_brief: designBriefSchema.nullable().optional(),
    clear_tokens: designTokenClearFlagsSchema.optional(),
  })
  .refine(
    (v) =>
      v.platform !== undefined ||
      v.foundation_slug !== undefined ||
      v.ui_style !== undefined ||
      v.tokens_override !== undefined ||
      v.page_background_pattern_patch !== undefined ||
      v.user_brief !== undefined ||
      v.clear_tokens !== undefined,
    { message: "Minimal satu field perubahan setup desain wajib diisi." },
  )
  .refine(
    (v) =>
      !(
        v.foundation_slug !== undefined &&
        v.foundation_slug !== null &&
        v.tokens_override?.customPalette !== undefined &&
        v.tokens_override.customPalette !== null
      ),
    {
      message:
        'Tidak boleh mengirim "foundation_slug" sekaligus "tokens_override.customPalette". Pilih salah satu atau set salah satunya ke null.',
    },
  );

export const designPlanPageInputSchema = z.object({
  key: kebabKeySchema,
  title: z.string().trim().min(2).max(60),
  purpose: z.string().trim().min(10).max(300),
  route: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^\//, 'Route halaman harus diawali "/".'),
  platform: designPagePlatformSchema.optional(),
  surface_mode: designSurfaceModeSchema.optional(),
  feature_keys: z.array(kebabKeySchema).min(1).max(6),
  sections: z.array(z.string().trim().min(2).max(80)).min(2).max(10),
  states: z.array(designPageStateSchema).max(4).optional().default([]),
  notes: z.string().trim().max(300).optional(),
});

export const saveDesignPlanSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  pages: z
    .array(designPlanPageInputSchema)
    .min(MIN_DESIGN_PAGES)
    .max(MAX_DESIGN_PAGES_BOTH),
  custom_palette: designCustomPaletteSchema.nullable().optional(),
  typography: designCustomTypographySchema.nullable().optional(),
  shared_css: designSharedCssSchema.nullable().optional(),
  design_read: z.string().trim().min(10).max(300).nullable().optional(),
  enabled_plugins: z.array(designPluginIdSchema).max(MAX_DESIGN_PLUGINS).optional(),
  sandbox_mode: designSandboxModeSchema.optional(),
  sandbox_dependencies: designSandboxDepsSchema.nullable().optional(),
});

export const dashboardSaveDesignPlanSchema = z.object({
  pages: z
    .array(designPlanPageInputSchema)
    .min(MIN_DESIGN_PAGES)
    .max(MAX_DESIGN_PAGES_BOTH),
});

export const addDesignPageSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page: designPlanPageInputSchema,
});

export const addDesignPagesSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  pages: z
    .array(designPlanPageInputSchema)
    .min(1)
    .max(MAX_ADD_DESIGN_PAGES_BATCH),
});

export const saveDesignPageSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema,
  html: z.string().min(100, "HTML minimal 100 karakter.").max(204_800, "HTML maksimal 200 KB."),
  summary: z.string().trim().min(5).max(500),
  sandbox_code: z
    .string()
    .min(20, "Kode sandbox minimal 20 karakter.")
    .max(MAX_SANDBOX_CODE_CHARS, "Kode sandbox maksimal 200 KB.")
    .optional(),
});

export const getDesignPageSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema,
  version: z.number().int().min(1).max(10_000).optional(),
});

export const listDesignCommentsSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema.optional(),
  status: designCommentStatusSchema.optional(),
  limit: z.number().int().min(1).max(200).optional(),
  offset: z.number().int().min(0).max(4_000).optional(),
});

export const resolveDesignCommentSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  comment_id: z.string().uuid("comment_id harus berupa UUID yang valid."),
  note: z.string().trim().min(3).max(300),
});

export const saveDesignNotesSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  notes_markdown: z.string().trim().min(20).max(20_000),
});

export const MAX_DESIGN_COMMENT_BATCH_TARGETS = 10;

export const designCommentTargetSchema = z.object({
  vk_id: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^(frame|v\d+|sb\d+)$/, "vk_id elemen tidak valid."),
  tag: z.string().trim().min(1).max(40),
  text_snippet: z.string().trim().max(80).default(""),
  rect: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .optional()
    .default({ x: 0, y: 0, width: 0, height: 0 }),
});

export type DesignCommentTargetInput = z.infer<typeof designCommentTargetSchema>;

export const createDesignCommentSchema = designCommentTargetSchema.extend({
  text: z.string().trim().min(2).max(500),
});

export const createDesignCommentBatchSchema = z.object({
  targets: z
    .array(designCommentTargetSchema)
    .min(1, "Pilih minimal 1 area untuk dikomentari.")
    .max(
      MAX_DESIGN_COMMENT_BATCH_TARGETS,
      `Maksimal ${MAX_DESIGN_COMMENT_BATCH_TARGETS} area per pengiriman komentar.`,
    ),
  text: z.string().trim().min(2).max(500),
});

export function parseCreateDesignCommentPayload(raw: unknown):
  | {
      success: true;
      data: { targets: DesignCommentTargetInput[]; text: string };
    }
  | { success: false; message: string } {
  if (
    raw &&
    typeof raw === "object" &&
    "targets" in raw &&
    Array.isArray((raw as { targets?: unknown }).targets)
  ) {
    const parsedBatch = createDesignCommentBatchSchema.safeParse(raw);
    if (!parsedBatch.success) {
      return {
        success: false,
        message:
          parsedBatch.error.issues[0]?.message ?? "Data komentar tidak valid.",
      };
    }
    return { success: true, data: parsedBatch.data };
  }

  const parsedSingle = createDesignCommentSchema.safeParse(raw);
  if (!parsedSingle.success) {
    return {
      success: false,
      message:
        parsedSingle.error.issues[0]?.message ?? "Data komentar tidak valid.",
    };
  }

  return {
    success: true,
    data: {
      targets: [
        {
          vk_id: parsedSingle.data.vk_id,
          tag: parsedSingle.data.tag,
          text_snippet: parsedSingle.data.text_snippet,
          rect: parsedSingle.data.rect,
        },
      ],
      text: parsedSingle.data.text,
    },
  };
}

export const updateDesignCommentSchema = z.object({
  status: designCommentStatusSchema,
  resolution_note: z.string().trim().max(300).optional(),
});

export const reopenDesignSchema = z
  .object({
    page_keys: z
      .array(kebabKeySchema)
      .min(1, "Pilih minimal satu halaman untuk direvisi.")
      .max(
        MAX_DESIGN_PAGES_BOTH,
        `Maksimal ${MAX_DESIGN_PAGES_BOTH} halaman dalam satu permintaan revisi.`,
      )
      .optional(),
    note: z
      .string()
      .trim()
      .max(500, "Catatan revisi maksimal 500 karakter.")
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined))
      .refine(
        (v) => v === undefined || v.length >= 2,
        "Catatan revisi minimal 2 karakter jika diisi.",
      ),
  })
  .refine(
    (v) => !v.note || (Array.isArray(v.page_keys) && v.page_keys.length > 0),
    {
      message: "Catatan revisi (note) wajib disertai minimal satu page_keys.",
    },
  );

export const getTaskDesignSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema.optional(),
  include: z
    .array(
      z.enum(["design_md", "html", "tokens", "motion", "references", "kit_css"]),
    )
    .optional(),
});

export const linkTasksToDesignSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  links: z
    .array(
      z.object({
        task_key: z
          .string()
          .trim()
          .regex(/^T-\d{3,4}$/, "task_key harus berformat T-001 sampai T-9999."),
        design_page_key: kebabKeySchema,
      }),
    )
    .min(1)
    .max(100),
});

export const updateDesignTokensSchema = z
  .object({
    project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
    foundation_slug: z.string().trim().min(1).max(80).nullable().optional(),
    custom_palette: designCustomPaletteSchema.nullable().optional(),
    primary: hex6Schema.nullable().optional(),
    color_mode: designColorModeSchema.optional(),
    typography: designCustomTypographySchema.nullable().optional(),
    radius_preset: designRadiusPresetSchema.optional(),
    effect_level: designEffectLevelSchema.optional(),
    shared_css: designSharedCssSchema.nullable().optional(),
    enabled_plugins: z
      .array(designPluginIdSchema)
      .max(MAX_DESIGN_PLUGINS)
      .nullable()
      .optional(),
    sandbox_mode: designSandboxModeSchema.optional(),
    sandbox_dependencies: designSandboxDepsSchema.nullable().optional(),
  })
  .strict()
  .refine(
    (v) =>
      v.foundation_slug !== undefined ||
      v.custom_palette !== undefined ||
      v.primary !== undefined ||
      v.color_mode !== undefined ||
      v.typography !== undefined ||
      v.radius_preset !== undefined ||
      v.effect_level !== undefined ||
      v.shared_css !== undefined ||
      v.enabled_plugins !== undefined ||
      v.sandbox_mode !== undefined ||
      v.sandbox_dependencies !== undefined,
    { message: "Minimal satu field token desain wajib diisi." },
  )
  .refine(
    (v) => !(typeof v.foundation_slug === "string" && v.custom_palette != null),
    {
      message:
        "Tidak dapat mengisi foundation_slug dan custom_palette secara bersamaan. Pilih salah satu atau set salah satunya null.",
    },
  );

export const designTemplatePackCategorySchema = z.enum([
  "saas",
  "portfolio",
  "editorial",
  "ecommerce",
  "dashboard",
  "creative",
  "custom",
]);

export const designTemplatePackSuggestedPageSchema = z.object({
  key: kebabKeySchema,
  title: z.string().trim().min(2).max(60),
  route: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^\//, 'Route halaman harus diawali "/".'),
  surfaceMode: designSurfaceModeSchema,
});

export const designTemplatePackPayloadSchema = z.object({
  schemaVersion: z.literal(1).optional().default(1),
  slug: z.string().trim().min(2).max(64).optional(),
  name: z.string().trim().min(2, "Nama template minimal 2 karakter.").max(80),
  description: z.string().trim().max(300).optional().default(""),
  category: designTemplatePackCategorySchema.optional().default("custom"),
  platform: designPlatformSchema.optional(),
  foundationSlug: z.string().trim().min(1).max(80).nullable().optional(),
  uiStyle: designUiStyleSchema.optional().default("custom"),
  userBrief: z.string().trim().max(2500).optional(),
  customPalette: designCustomPaletteSchema.nullable().optional(),
  typography: designCustomTypographySchema.nullable().optional(),
  sharedCss: z.string().max(24_000).nullable().optional(),
  enabledPlugins: z
    .array(designPluginIdSchema)
    .max(MAX_DESIGN_PLUGINS)
    .optional()
    .default([]),
  effectLevel: designEffectLevelSchema.optional().default("balanced"),
  radiusPreset: designRadiusPresetSchema.optional().default("medium"),
  colorMode: designColorModeSchema.optional().default("light"),
  sandboxMode: designSandboxModeSchema.optional().default("standard"),
  sandboxDependencies: designSandboxDepsSchema.nullable().optional(),
  suggestedPages: z
    .array(designTemplatePackSuggestedPageSchema)
    .max(12)
    .optional(),
});

export const createDesignTemplatePackSchema = z.object({
  pack: designTemplatePackPayloadSchema,
});

export type DesignPlatform = z.infer<typeof designPlatformSchema>;
export type DesignProjectStatus = z.infer<typeof designProjectStatusSchema>;
export type DesignPageStatus = z.infer<typeof designPageStatusSchema>;
export type DesignPageState = z.infer<typeof designPageStateSchema>;
export type DesignRadiusPreset = z.infer<typeof designRadiusPresetSchema>;
export type DesignEffectLevel = z.infer<typeof designEffectLevelSchema>;
export type DesignBackgroundPatternTone = z.infer<
  typeof designBackgroundPatternToneSchema
>;
export type DesignColorMode = z.infer<typeof designColorModeSchema>;
export type DesignPagePatternEntry = z.infer<typeof designPagePatternEntrySchema>;
export type DesignTokensOverride = z.infer<typeof designTokensOverrideSchema>;
export type DesignPlanPageInput = z.infer<typeof designPlanPageInputSchema>;
export type DesignCommentStatus = z.infer<typeof designCommentStatusSchema>;
export type DesignSurfaceMode = z.infer<typeof designSurfaceModeSchema>;
export type DesignSandboxMode = z.infer<typeof designSandboxModeSchema>;
export type DesignTemplatePackCategory = z.infer<
  typeof designTemplatePackCategorySchema
>;
export type DesignTemplatePackPayload = z.infer<
  typeof designTemplatePackPayloadSchema
>;
export type { DesignPluginId };
export type ReopenDesignInput = z.infer<typeof reopenDesignSchema>;
export type UpdateDesignTokensInput = z.infer<typeof updateDesignTokensSchema>;

