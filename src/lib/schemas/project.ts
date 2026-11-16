import { z } from "zod";

export const projectLanguageSchema = z.enum(["id", "en"]);

export const startProjectSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(10, "Ide aplikasi minimal 10 karakter.")
    .max(2000, "Ide aplikasi maksimal 2000 karakter."),
  language: projectLanguageSchema.optional().default("id"),
  template_slug: z.string().trim().min(1).max(80).optional(),
});

export const createWebProjectSchema = z.object({
  idea: z
    .string()
    .trim()
    .min(10, "Ide aplikasi minimal 10 karakter.")
    .max(2000, "Ide aplikasi maksimal 2000 karakter."),
  title: z.string().trim().min(1).max(120).optional(),
  language: projectLanguageSchema.optional().default("id"),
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

export type ProjectLanguage = z.infer<typeof projectLanguageSchema>;
export type StartProjectInput = z.infer<typeof startProjectSchema>;
export type CreateWebProjectInput = z.infer<typeof createWebProjectSchema>;

