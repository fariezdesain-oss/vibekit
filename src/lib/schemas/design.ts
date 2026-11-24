import { z } from "zod";
import {
  DESIGN_BRIEF_MAX_LENGTH,
  MAX_DESIGN_REFERENCE_BYTES,
} from "@/core/design-references";
import { DESIGN_UI_STYLE_SLUGS } from "@/design/styles/catalog";

export const designPlatformSchema = z.enum(["web", "mobile"]);
export const designUiStyleSchema = z.enum(DESIGN_UI_STYLE_SLUGS);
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

export const kebabKeySchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Key harus berformat kebab-case unik.");

export const MAX_DESIGN_PATTERN_COMBO = 6;
export const MAX_DESIGN_PAGE_PATTERNS = 12;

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

export const designTokensOverrideSchema = z
  .object({
    primary: z
      .string()
      .trim()
      .regex(/^#[0-9a-fA-F]{6}$/, "Warna utama harus format hex 6 digit (#RRGGBB).")
      .optional(),
    radiusPreset: designRadiusPresetSchema.optional(),
    effectLevel: designEffectLevelSchema.optional(),
    colorMode: designColorModeSchema.optional(),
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
  ui_style: designUiStyleSchema.default("neo-brutalism"),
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

export const updateDesignSetupSchema = z
  .object({
    platform: designPlatformSchema.optional(),
    foundation_slug: z.string().trim().min(1).max(80).nullable().optional(),
    ui_style: designUiStyleSchema.optional(),
    tokens_override: designTokensOverrideSchema.nullable().optional(),
    page_background_pattern_patch: pageBackgroundPatternPatchSchema.optional(),
    user_brief: designBriefSchema.nullable().optional(),
  })
  .refine(
    (v) =>
      v.platform !== undefined ||
      v.foundation_slug !== undefined ||
      v.ui_style !== undefined ||
      v.tokens_override !== undefined ||
      v.page_background_pattern_patch !== undefined ||
      v.user_brief !== undefined,
    { message: "Minimal satu field perubahan setup desain wajib diisi." },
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
  feature_keys: z.array(kebabKeySchema).min(1).max(6),
  sections: z.array(z.string().trim().min(2).max(80)).min(2).max(10),
  states: z.array(designPageStateSchema).max(4).optional().default([]),
  notes: z.string().trim().max(300).optional(),
});

export const saveDesignPlanSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  pages: z.array(designPlanPageInputSchema).min(3).max(12),
});

export const dashboardSaveDesignPlanSchema = z.object({
  pages: z.array(designPlanPageInputSchema).min(3).max(12),
});

export const addDesignPageSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page: designPlanPageInputSchema,
});

export const saveDesignPageSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema,
  html: z.string().min(100, "HTML minimal 100 karakter.").max(204_800, "HTML maksimal 200 KB."),
  summary: z.string().trim().min(5).max(500),
});

export const getDesignPageSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema,
  version: z.number().int().positive().optional(),
});

export const listDesignCommentsSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema.optional(),
  status: designCommentStatusSchema.optional(),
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

export const createDesignCommentSchema = z.object({
  vk_id: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^(frame|v\d+)$/, "vk_id elemen tidak valid."),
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
  text: z.string().trim().min(2).max(500),
});

export const updateDesignCommentSchema = z.object({
  status: designCommentStatusSchema,
  resolution_note: z.string().trim().max(300).optional(),
});

export const getTaskDesignSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  page_key: kebabKeySchema.optional(),
  include: z
    .array(z.enum(["design_md", "html", "tokens"]))
    .optional(),
});

export const linkTasksToDesignSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  links: z
    .array(
      z.object({
        task_key: z.string().trim().regex(/^T-\d{3}$/, "task_key harus berformat T-001.."),
        design_page_key: kebabKeySchema,
      }),
    )
    .min(1)
    .max(100),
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

