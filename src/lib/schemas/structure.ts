import { z } from "zod";
import { KEBAB_KEY_REGEX } from "./questions";

export const MAX_PROJECT_PHASES = 6;
export const MAX_MAIN_FEATURES = 24;
export const MAX_SUB_FEATURES_PER_FEATURE = 12;

export const featurePrioritySchema = z.enum(["high", "medium", "low"]);

export const boundaryItemSchema = z
  .string()
  .trim()
  .min(3, "Setiap butir batasan/non-goal minimal 3 karakter.")
  .max(200, "Setiap butir batasan/non-goal maksimal 200 karakter.");

export const subFeatureInputSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2, "Key sub-fitur minimal 2 karakter.")
    .max(60, "Key sub-fitur maksimal 60 karakter.")
    .regex(KEBAB_KEY_REGEX, "Key sub-fitur harus kebab-case huruf kecil & angka."),
  title: z
    .string()
    .trim()
    .min(2, "Judul sub-fitur minimal 2 karakter.")
    .max(60, "Judul sub-fitur maksimal 60 karakter."),
  description: z
    .string()
    .trim()
    .max(300, "Deskripsi sub-fitur maksimal 300 karakter.")
    .default(""),
});

export const featureInputSchema = z.object({
  key: z
    .string()
    .trim()
    .min(2, "Key fitur minimal 2 karakter.")
    .max(60, "Key fitur maksimal 60 karakter.")
    .regex(KEBAB_KEY_REGEX, "Key fitur harus kebab-case huruf kecil & angka."),
  title: z
    .string()
    .trim()
    .min(2, "Judul fitur minimal 2 karakter.")
    .max(60, "Judul fitur maksimal 60 karakter."),
  description: z
    .string()
    .trim()
    .max(300, "Deskripsi fitur maksimal 300 karakter.")
    .default(""),
  phase: z
    .number()
    .int("Fase harus bilangan bulat.")
    .min(1, "Fase minimal 1.")
    .max(MAX_PROJECT_PHASES, `Fase maksimal ${MAX_PROJECT_PHASES}.`),
  priority: featurePrioritySchema.default("medium"),
  constraints: z
    .array(boundaryItemSchema)
    .max(8, "Maksimal 8 butir batasan per fitur.")
    .optional()
    .default([]),
  non_goals: z
    .array(boundaryItemSchema)
    .max(8, "Maksimal 8 butir non-goal per fitur.")
    .optional()
    .default([]),
  sub_features: z
    .array(subFeatureInputSchema)
    .min(1, "Setiap fitur minimal memiliki 1 sub-fitur.")
    .max(
      MAX_SUB_FEATURES_PER_FEATURE,
      `Setiap fitur maksimal memiliki ${MAX_SUB_FEATURES_PER_FEATURE} sub-fitur.`,
    ),
});

export const saveStructureSchema = z
  .object({
    project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
    summary: z
      .string()
      .trim()
      .max(1000, "Ringkasan maksimal 1000 karakter.")
      .optional(),
    features: z
      .array(featureInputSchema)
      .min(3, "Minimal harus ada 3 fitur utama.")
      .max(MAX_MAIN_FEATURES, `Maksimal ${MAX_MAIN_FEATURES} fitur utama.`),
  })
  .superRefine((val, ctx) => {
    val.features.forEach((feature, idx) => {
      if (feature.phase === 1) {
        if ((feature.constraints?.length ?? 0) < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["features", idx, "constraints"],
            message: `Fitur Fase 1 "${feature.title}" wajib memiliki minimal 1 butir constraints (batasan bisnis/teknis).`,
          });
        }
        if ((feature.non_goals?.length ?? 0) < 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["features", idx, "non_goals"],
            message: `Fitur Fase 1 "${feature.title}" wajib memiliki minimal 1 butir non_goals (yang dilarang dibuat di fitur ini).`,
          });
        }
      }
    });
  });

export const dashboardStructureSchema = z.object({
  summary: z.string().trim().max(1000).optional(),
  features: z
    .array(featureInputSchema)
    .min(1, "Minimal harus ada 1 fitur utama.")
    .max(MAX_MAIN_FEATURES, `Maksimal ${MAX_MAIN_FEATURES} fitur utama.`),
});

export type FeaturePriority = z.infer<typeof featurePrioritySchema>;
export type SubFeatureInput = z.infer<typeof subFeatureInputSchema>;
export type FeatureInput = z.infer<typeof featureInputSchema>;
export type SaveStructureInput = z.infer<typeof saveStructureSchema>;
export type DashboardStructureInput = z.infer<typeof dashboardStructureSchema>;

