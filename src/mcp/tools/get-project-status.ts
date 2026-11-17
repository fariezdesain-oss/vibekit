import { stageAtLeast } from "@/core/state-machine";
import { listPrdForProject } from "@/db/repositories/prd-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { listQuestionsWithAnswers } from "@/db/repositories/questions-repo";
import { getTaskCountsMap } from "@/db/repositories/tasks-repo";
import { resolveTemplateDetail } from "@/db/repositories/templates-repo";
import { projectIdInputSchema } from "@/lib/schemas/project";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getStatusNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const getProjectStatusTool: McpToolDefinition<
  typeof projectIdInputSchema
> = {
  name: "get_project_status",
  description:
    "Mengambil status terkini project beserta ringkasan progres dan LANGKAH_BERIKUTNYA. Wajib dipanggil setiap memulai atau melanjutkan sesi.",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id berupa UUID yang valid.",
  example: { project_id: "11111111-1111-4111-8111-111111111111" },
  async execute(input, ctx) {
    const project = await getProjectForUser(ctx.auth.userId, input.project_id);
    if (!project) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project dengan id "${input.project_id}" tidak ditemukan atau bukan milik Anda.`,
        fix: "Panggil list_projects untuk melihat daftar project_id yang valid.",
      });
    }

    const qData = await listQuestionsWithAnswers(ctx.auth.userId, project.id);
    const hasQuestions = (qData?.items.length ?? 0) > 0;
    const answersSubmitted = project.answersSubmittedAt !== null;
    const structureApproved =
      Boolean(project.structureApprovedAt) ||
      stageAtLeast(project.stage, "prd");
    const prdApproved =
      Boolean(project.prdApprovedAt) || stageAtLeast(project.stage, "tasks");
    const executionApproved =
      Boolean(project.executionApprovedAt) ||
      stageAtLeast(project.stage, "implementation");

    const prdData = await listPrdForProject(ctx.auth.userId, project.id);
    const prdDone = prdData?.completeness.done ?? [];
    const prdMissing = prdData?.completeness.missing ?? [];
    const countsMap = await getTaskCountsMap([project.id]);
    const templateDetail = await resolveTemplateDetail(project.templateSlug);
    const counts = countsMap.get(project.id) ?? {
      todo: 0,
      in_progress: 0,
      done: 0,
      failed: 0,
    };

    return formatMcpSuccess({
      summary: `Status project "${project.title}": tahap ${project.stage}.`,
      data: {
        title: project.title,
        idea: project.idea,
        stage: project.stage,
        language: project.language,
        platforms: project.platforms ?? [],
        storage_mode: project.storageMode ?? null,
        template: project.templateSlug,
        template_detail: templateDetail,
        counts,
        answers_submitted: answersSubmitted,
        structure_approved: structureApproved,
        prd_approved: prdApproved,
        execution_approved: executionApproved,
        prd_sections_done: prdDone,
        prd_sections_missing: prdMissing,
      },
      nextSteps: getStatusNextSteps({
        language: project.language,
        projectId: project.id,
        stage: project.stage,
        hasQuestions,
        answersSubmitted,
        structureApproved,
        prdApproved,
        executionApproved,
        prdMissing,
        answerUrl: `${ctx.appBaseUrl}/app/p/${project.id}/questions`,
        mapUrl: `${ctx.appBaseUrl}/app/p/${project.id}/map`,
        prdUrl: `${ctx.appBaseUrl}/app/p/${project.id}/prd`,
        tasksUrl: `${ctx.appBaseUrl}/app/p/${project.id}/tasks`,
      }),
    });
  },
};
