import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { claimNextTaskTx } from "@/db/repositories/tasks-repo";
import { projectIdInputSchema } from "@/lib/schemas/project";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import {
  getImplementationLoopSteps,
  getImplementationRules,
} from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const getNextTaskTool: McpToolDefinition<typeof projectIdInputSchema> = {
  name: "get_next_task",
  description:
    "Mengambil secara atomik 1 task berikutnya yang siap dikerjakan (beserta konteks PRD, tech stack, dan aturan kerja).",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id berupa UUID yang valid.",
  example: { project_id: "<uuid>" },
  async execute(input, ctx) {
    const project = await getProjectForUser(ctx.auth.userId, input.project_id);
    if (!project) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    const stageCheck = assertAllowedStageForTool(
      project.stage,
      "get_next_task",
      {
        executionApproved:
          Boolean(project.executionApprovedAt) ||
          stageAtLeast(project.stage, "implementation"),
      },
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const claimed = await claimNextTaskTx(ctx.auth.userId, project.id);
    if (!claimed.ok) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    if (!claimed.task) {
      const reasonSteps: Record<
        "all_done" | "blocked" | "waiting_in_progress",
        string[]
      > = {
        all_done: [
          "Semua task telah selesai! Beri tahu user bahwa project sudah rampung.",
        ],
        waiting_in_progress: [
          "Masih ada task yang sedang dikerjakan agent lain. Tunggu hingga selesai atau cek dengan list_tasks.",
        ],
        blocked: [
          "Task yang tersisa terblokir oleh dependensi yang gagal (retryable=false). Jelaskan kendalanya kepada user untuk mendapat keputusan.",
        ],
      };

      return formatMcpSuccess({
        summary: `Tidak ada task yang dapat diambil saat ini (${claimed.reason}).`,
        data: { task: null, reason: claimed.reason },
        nextSteps: reasonSteps[claimed.reason],
      });
    }

    const rules = [...getImplementationRules(project.language)];
    if (claimed.isFirstTask) {
      rules.unshift(
        project.language === "en"
          ? "If this session has not read the full PRD yet, call get_prd once before starting the first task; for later tasks rely on context.relevant_prd or call get_prd with a section filter."
          : "Jika sesi ini belum membaca PRD lengkap, panggil get_prd sekali sebelum mulai mengoding task pertama; untuk task berikutnya cukup gunakan context.relevant_prd atau get_prd per section.",
      );
      if (claimed.context.templateRepoUrl) {
        rules.unshift(
          project.language === "en"
            ? `Clone the starter repository first because this is the first task with a template: ${claimed.context.templateRepoUrl}`
            : `Karena ini task pertama dan template dipilih, clone starter repository terlebih dahulu dari: ${claimed.context.templateRepoUrl}`,
        );
      }
    }

    return formatMcpSuccess({
      summary: `Task ${claimed.task.key} ("${claimed.task.title}") diklaim untuk dikerjakan.`,
      data: {
        task: {
          key: claimed.task.key,
          title: claimed.task.title,
          description: claimed.task.description,
          feature_key: claimed.task.featureKey,
          sub_feature_key: claimed.task.subFeatureKey,
          phase: claimed.task.phase,
          priority: claimed.task.priority,
          acceptance_criteria: claimed.task.acceptanceCriteria,
          depends_on: claimed.task.dependsOn,
          attempts: claimed.task.attempts,
        },
        context: {
          project_title: project.title,
          platforms: project.platforms ?? [],
          storage_mode: project.storageMode ?? null,
          tech_stack: claimed.context.techStack,
          relevant_prd: {
            requirements: claimed.context.requirements,
            core_features_excerpt: claimed.context.coreFeaturesExcerpt,
            architecture_excerpt: claimed.context.architectureExcerpt,
            database_schema_excerpt: claimed.context.databaseSchemaExcerpt,
          },
          template: claimed.context.templateRepoUrl
            ? { repo_url: claimed.context.templateRepoUrl }
            : {},
          rules,
        },
      },
      nextSteps: getImplementationLoopSteps(project.language),
    });
  },
};

