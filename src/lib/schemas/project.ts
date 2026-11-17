import { z } from "zod";
import { normalizePlatforms } from "@/core/templates";

export const IDEA_MIN_LENGTH = 10;
export const IDEA_MAX_LENGTH = 10_000;

export const projectLanguageSchema = z.enum(["id", "en"]);
export const targetPlatformSchema = z.enum(["web", "desktop", "mobile"]);
export const storageModeSchema = z.enum(["local", "non_local"]);

export const startProjectSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(IDEA_MIN_LENGTH, "Ide aplikasi minimal 10 karakter.")
    .max(
      IDEA_MAX_LENGTH,
      `Ide aplikasi maksimal ${IDEA_MAX_LENGTH.toLocaleString("id-ID")} karakter.`,
    ),
  language: projectLanguageSchema.optional().default("id"),
  platforms: z
    .array(targetPlatformSchema)
    .max(3)
    .optional()
    .default([])
    .transform((items) => normalizePlatforms(items)),
  storage_mode: storageModeSchema.optional().nullable().default(null),
  template_slug: z.string().trim().min(1).max(80).optional(),
});

export const createWebProjectSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(IDEA_MIN_LENGTH, "Ide aplikasi minimal 10 karakter.")
    .max(
      IDEA_MAX_LENGTH,
      `Ide aplikasi maksimal ${IDEA_MAX_LENGTH.toLocaleString("id-ID")} karakter.`,
    ),
  title: z.string().trim().min(1).max(120).optional(),
  language: projectLanguageSchema.optional().default("id"),
  platforms: z
    .array(targetPlatformSchema)
    .max(3)
    .optional()
    .default([])
    .transform((items) => normalizePlatforms(items)),
  storage_mode: storageModeSchema.optional().nullable().default(null),
  template_slug: z.string().trim().min(1).max(80).optional(),
});

export const updateProjectTitleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Judul project wajib diisi.")
    .max(120, "Judul project maksimal 120 karakter."),
});

export const projectIdInputSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
});

export const projectApprovalGateSchema = z.enum([
  "structure",
  "prd",
  "execution",
]);

export const approveProjectGateSchema = z.object({
  gate: projectApprovalGateSchema,
});

export type ProjectLanguage = z.infer<typeof projectLanguageSchema>;
export type TargetPlatformInput = z.infer<typeof targetPlatformSchema>;
export type StorageModeInput = z.infer<typeof storageModeSchema>;
export type ProjectApprovalGate = z.infer<typeof projectApprovalGateSchema>;
export type StartProjectInput = z.infer<typeof startProjectSchema>;
export type CreateWebProjectInput = z.infer<typeof createWebProjectSchema>;

