import { z } from "zod";
import { kebabKeySchema } from "./design";
import { featurePrioritySchema, MAX_PROJECT_PHASES } from "./structure";

export const TASK_KEY_REGEX = /^T-\d{3,4}$/;
export const MAX_TASKS_PER_PROJECT = 1_000;
export const SYSTEM_FOUNDATION_FEATURE_KEY = "_foundation" as const;
export const SYSTEM_FOUNDATION_FEATURE_LABEL = "Fondasi & Setup" as const;
export const TASK_DESCRIPTION_MAX_LENGTH = 4_000;

export function isSystemFoundationFeatureKey(key: string): boolean {
  return key === SYSTEM_FOUNDATION_FEATURE_KEY;
}

export const taskOutOfScopeItemSchema = z
  .string()
  .trim()
  .min(5, "Setiap butir out_of_scope minimal 5 karakter.")
  .max(200, "Setiap butir out_of_scope maksimal 200 karakter.");

export const taskStatusSchema = z.enum([
  "todo",
  "in_progress",
  "done",
  "failed",
]);

export const taskItemInputSchema = z.object({
  key: z
    .string()
    .trim()
    .regex(
      TASK_KEY_REGEX,
      "Key task harus berformat T-001 sampai T-9999.",
    ),
  title: z
    .string()
    .trim()
    .min(5, "Judul task minimal 5 karakter.")
    .max(120, "Judul task maksimal 120 karakter."),
  description: z
    .string()
    .trim()
    .min(10, "Deskripsi task minimal 10 karakter.")
    .max(
      TASK_DESCRIPTION_MAX_LENGTH,
      "Deskripsi task maksimal 4000 karakter.",
    ),
  feature_key: z.string().trim().min(1, "feature_key wajib diisi."),
  sub_feature_key: z.string().trim().min(1).nullable().optional(),
  phase: z.number().int().min(1).max(MAX_PROJECT_PHASES),
  priority: featurePrioritySchema.default("medium"),
  acceptance_criteria: z
    .array(
      z
        .string()
        .trim()
        .min(5, "Setiap kriteria penerimaan minimal 5 karakter.")
        .max(200, "Setiap kriteria penerimaan maksimal 200 karakter."),
    )
    .min(1, "Minimal 1 kriteria penerimaan.")
    .max(8, "Maksimal 8 kriteria penerimaan."),
  out_of_scope: z
    .array(taskOutOfScopeItemSchema)
    .max(8, "Maksimal 8 butir out_of_scope per task.")
    .optional()
    .default([]),
  depends_on: z
    .array(z.string().trim().regex(TASK_KEY_REGEX))
    .max(20)
    .optional()
    .default([]),
  design_page_key: kebabKeySchema.nullable().optional(),
});

export const createTasksSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  mode: z.enum(["append", "replace"]).optional().default("append"),
  tasks: z
    .array(taskItemInputSchema)
    .min(1, "Minimal 1 task.")
    .max(100, "Maksimal 100 task per panggilan."),
});

export const listTasksSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  status: taskStatusSchema.optional(),
  phase: z.number().int().min(1).max(MAX_PROJECT_PHASES).optional(),
  feature_key: z.string().trim().min(1).max(60).optional(),
  limit: z.number().int().min(1).max(200).optional(),
  offset: z.number().int().min(0).max(10_000).optional(),
});

export const completeTaskSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  task_key: z
    .string()
    .trim()
    .regex(TASK_KEY_REGEX, "Format task_key harus T-001 sampai T-9999."),
  summary: z
    .string()
    .trim()
    .min(10, "Ringkasan hasil minimal 10 karakter.")
    .max(1500, "Ringkasan hasil maksimal 1500 karakter."),
  files_changed: z
    .array(z.string().trim().min(1).max(300))
    .max(50, "Maksimal 50 file.")
    .optional()
    .default([]),
});

export const failTaskSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  task_key: z
    .string()
    .trim()
    .regex(TASK_KEY_REGEX, "Format task_key harus T-001 sampai T-9999."),
  reason: z
    .string()
    .trim()
    .min(10, "Alasan kegagalan minimal 10 karakter.")
    .max(1500, "Alasan kegagalan maksimal 1500 karakter."),
  retryable: z.boolean().optional().default(true),
});

export const dashboardCreateTaskSchema = taskItemInputSchema.omit({ key: true }).extend({
  key: z.string().trim().regex(TASK_KEY_REGEX).optional(),
});

export const dashboardUpdateTaskSchema = z
  .object({
    title: z.string().trim().min(5).max(120).optional(),
    description: z.string().trim().min(10).max(TASK_DESCRIPTION_MAX_LENGTH).optional(),
    status: taskStatusSchema.optional(),
    phase: z.number().int().min(1).max(MAX_PROJECT_PHASES).optional(),
    priority: featurePrioritySchema.optional(),
    acceptance_criteria: z
      .array(z.string().trim().min(5).max(200))
      .min(1)
      .max(8)
      .optional(),
    out_of_scope: z.array(taskOutOfScopeItemSchema).max(8).optional(),
    depends_on: z.array(z.string().trim().regex(TASK_KEY_REGEX)).max(20).optional(),
    retryable: z.boolean().optional(),
    design_page_key: kebabKeySchema.nullable().optional(),
    design_stale: z.boolean().optional(),
  })
  .refine(
    (val) => Object.values(val).some((field) => field !== undefined),
    { message: "Minimal satu field perubahan wajib diisi." },
  );

export const dashboardBulkDeleteTasksSchema = z.object({
  keys: z
    .array(z.string().trim().regex(TASK_KEY_REGEX))
    .min(1)
    .max(MAX_TASKS_PER_PROJECT),
});

export const dashboardBulkTasksSchema = dashboardBulkDeleteTasksSchema.extend({
  status: taskStatusSchema,
});

export type TaskStatus = z.infer<typeof taskStatusSchema>;
export type TaskItemInput = z.infer<typeof taskItemInputSchema>;
export type CreateTasksInput = z.infer<typeof createTasksSchema>;
export type ManualTaskPatchInput = z.input<typeof dashboardUpdateTaskSchema>;

