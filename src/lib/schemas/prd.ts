import { z } from "zod";

export const PRD_SECTION_ORDER = [
  "overview",
  "requirements",
  "core_features",
  "user_flow",
  "architecture",
  "database_schema",
  "tech_stack",
] as const;

export type PrdSectionName = (typeof PRD_SECTION_ORDER)[number];

export const PRD_SECTION_LABELS: Record<PrdSectionName, string> = {
  overview: "1. Overview",
  requirements: "2. Requirements",
  core_features: "3. Core Features",
  user_flow: "4. User Flow",
  architecture: "5. Architecture",
  database_schema: "6. Database Schema",
  tech_stack: "7. Tech Stack",
};

export const prdSectionEnumSchema = z.enum(PRD_SECTION_ORDER);

export const savePrdSectionSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  section: prdSectionEnumSchema,
  content_markdown: z
    .string()
    .trim()
    .min(50, "Konten PRD minimal 50 karakter.")
    .max(60_000, "Konten PRD per bagian maksimal 60.000 karakter."),
});

export const getPrdSchema = z.object({
  project_id: z.string().uuid("project_id harus berupa UUID yang valid."),
  section: prdSectionEnumSchema.optional(),
});

export const updatePrdDashboardSchema = z.object({
  content_markdown: z
    .string()
    .trim()
    .min(10, "Konten PRD minimal 10 karakter.")
    .max(60_000, "Konten PRD per bagian maksimal 60.000 karakter."),
});

export function computePrdCompleteness(existingSections: string[]): {
  done: PrdSectionName[];
  missing: PrdSectionName[];
} {
  const existing = new Set(existingSections);
  const done: PrdSectionName[] = [];
  const missing: PrdSectionName[] = [];
  for (const sec of PRD_SECTION_ORDER) {
    if (existing.has(sec)) {
      done.push(sec);
    } else {
      missing.push(sec);
    }
  }
  return { done, missing };
}

