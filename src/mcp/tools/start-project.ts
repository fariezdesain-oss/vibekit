import { detectProjectAuthPolicy } from "@/core/auth-policy";
import { toMcpAuthPolicySummary } from "@/db/repositories/auth-policy-repo";
import { createProjectTx } from "@/db/repositories/projects-repo";
import {
  getTemplateBySlug,
  listActiveTemplates,
} from "@/db/repositories/templates-repo";
import { IDEA_MIN_LENGTH, startProjectSchema } from "@/lib/schemas/project";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getStartProjectSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const startProjectTool: McpToolDefinition<typeof startProjectSchema> = {
  name: "start_project",
  description:
    "Memulai project VibeKit baru dari ide aplikasi pengguna dan masuk ke tahap pertanyaan klarifikasi.",
  inputSchema: startProjectSchema,
  fixHint: `Berikan idea (minimal ${IDEA_MIN_LENGTH} karakter) dan opsional language ('id'|'en') atau template_slug.`,
  example: {
    idea: "Aplikasi kasir sederhana untuk warung kelontong dengan stok otomatis",
    language: "id",
  },
  async execute(input, ctx) {
    if (ctx.auth.scopedProjectId) {
      return formatMcpError({
        code: "CONFLICT",
        problem:
          "Token API ini dibatasi hanya untuk 1 project sehingga tidak dapat membuat project baru.",
        fix: `Lanjutkan project ${ctx.auth.scopedProjectId} atau buat token user-wide baru di /app/connect.`,
      });
    }

    if (input.template_slug) {
      const tpl = await getTemplateBySlug(input.template_slug);
      if (!tpl) {
        const available = await listActiveTemplates();
        const slugs = available.map((item) => item.slug).join(", ");
        return formatMcpError({
          code: "VALIDATION_FAILED",
          problem: `template_slug "${input.template_slug}" tidak ditemukan pada katalog starter VibeKit.`,
          fix: `Gunakan salah satu template_slug yang tersedia (${slugs}) atau kosongkan template_slug.`,
          example: startProjectTool.example,
        });
      }
    }

    const result = await createProjectTx({
      userId: ctx.auth.userId,
      idea: input.idea,
      language: input.language,
      stage: "questions",
      platforms: input.platforms,
      storageMode: input.storage_mode ?? null,
      templateSlug: input.template_slug ?? null,
    });

    if (!result.ok) {
      if (result.code === "CONFLICT") {
        return formatMcpError({
          code: "CONFLICT",
          problem:
            "Terjadi konflik data saat membuat project baru (duplikasi slug atau data unik).",
          fix: "Coba ulangi dengan judul atau ide yang sedikit berbeda.",
        });
      }
      return formatMcpError({
        code: "CONFLICT",
        problem: "Batas maksimal 10 project per akun telah tercapai.",
        fix: "Hapus salah satu project lama di dashboard /app sebelum membuat project baru.",
      });
    }

    const authPolicy = detectProjectAuthPolicy({
      idea: result.project.idea,
      templateSlug: result.project.templateSlug ?? null,
      platforms: result.project.platforms ?? [],
      storageMode: result.project.storageMode ?? null,
    });
    const projectUrl = `${ctx.appBaseUrl}/app/p/${result.project.id}/questions`;
    return formatMcpSuccess({
      summary: `Project "${result.project.title}" berhasil dibuat pada tahap questions.`,
      data: {
        project_id: result.project.id,
        url: projectUrl,
        ...(authPolicy.requiresAuth
          ? { auth_policy: toMcpAuthPolicySummary(authPolicy) }
          : {}),
      },
      nextSteps: getStartProjectSteps({
        language: result.project.language,
        projectId: result.project.id,
        authEnforced: authPolicy.enforced,
      }),
    });
  },
};

