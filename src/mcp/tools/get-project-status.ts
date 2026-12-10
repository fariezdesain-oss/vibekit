import { buildMcpProjectAttachmentPayload } from "@/core/project-attachments";
import { findUnlinkedDesignPages } from "@/core/design-state";
import { stageAtLeast } from "@/core/state-machine";
import {
  computeProjectSyncState,
  findUncoveredFeatureKeys,
} from "@/core/sync-state";
import { findDesignGatedTasks } from "@/core/task-picker";
import {
  resolveProjectAuthPolicyFromProject,
  toMcpAuthPolicySummary,
} from "@/db/repositories/auth-policy-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { getLatestSyncEventIds } from "@/db/repositories/events-repo";
import { listParentFeatureKeys } from "@/db/repositories/features-repo";
import { getPrdCompletenessForProject } from "@/db/repositories/prd-repo";
import {
  listProjectAttachmentMetaForProject,
  listProjectAttachmentsForProject,
} from "@/db/repositories/project-attachments-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { countQuestionsForProject } from "@/db/repositories/questions-repo";
import { listTasksForProject } from "@/db/repositories/tasks-repo";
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

    const answersSubmitted = project.answersSubmittedAt !== null;
    const structureApproved =
      Boolean(project.structureApprovedAt) ||
      stageAtLeast(project.stage, "prd");
    const prdApproved =
      Boolean(project.prdApprovedAt) || stageAtLeast(project.stage, "tasks");
    const executionApproved =
      Boolean(project.executionApprovedAt) ||
      stageAtLeast(project.stage, "implementation");

    const [
      questionCount,
      prdCompleteness,
      templateDetail,
      parentFeatureKeys,
      syncEvents,
      tasksList,
      attachmentMeta,
      authPolicy,
    ] = await Promise.all([
      countQuestionsForProject(project.id),
      getPrdCompletenessForProject(project.id),
      resolveTemplateDetail(project.templateSlug),
      listParentFeatureKeys(project.id),
      getLatestSyncEventIds(project.id),
      listTasksForProject(ctx.auth.userId, project.id),
      listProjectAttachmentMetaForProject(ctx.auth.userId, project.id),
      resolveProjectAuthPolicyFromProject(project),
    ]);

    const designSummary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      project.id,
      {
        includeHtml: false,
        preloaded: {
          project,
          prdCompleteness,
          syncEvents,
        },
      },
    );

    const designInfo = designSummary?.design
      ? {
          status: designSummary.design.status,
          platform: designSummary.design.platform,
          foundation: designSummary.design.foundationSlug,
          approved_pages: designSummary.counts.approved,
          total_pages: designSummary.pages.length,
        }
      : null;

    const pageStatusMap = new Map(
      (designSummary?.pages ?? []).map((p) => [p.key, p.status]),
    );
    const allTasks = tasksList?.allTasks ?? [];
    const taskFeatureKeys = [...new Set(allTasks.map((t) => t.featureKey))];
    const { count: tasksWaitingDesign } = findDesignGatedTasks(
      allTasks.map((t) => ({
        ...t,
        designPageStatus: t.designPageKey
          ? (pageStatusMap.get(t.designPageKey) ?? null)
          : null,
      })),
    );
    const tasksDesignChanged = allTasks.filter((t) => t.designStale).length;
    const hasQuestions = questionCount > 0;
    const prdDone = prdCompleteness.done;
    const prdMissing = prdCompleteness.missing;
    const counts = tasksList?.counts ?? {
      todo: 0,
      in_progress: 0,
      done: 0,
      failed: 0,
    };
    const totalTasks =
      counts.todo + counts.in_progress + counts.done + counts.failed;
    const unlinkedDesignPages =
      designInfo && totalTasks > 0
        ? findUnlinkedDesignPages(
            (designSummary?.pages ?? []).map((p) => p.key),
            allTasks.map((t) => t.designPageKey),
          )
        : [];
    const hasStartedTasks = counts.done > 0 || counts.in_progress > 0;
    const uncoveredFeatures = findUncoveredFeatureKeys(
      parentFeatureKeys,
      taskFeatureKeys,
    );
    const syncState = computeProjectSyncState({
      stage: project.stage,
      prdDoneCount: prdDone.length,
      totalTasks,
      uncoveredFeatures,
      events: syncEvents,
    });

    const needsInlineIdeaAttachments =
      attachmentMeta.length > 0 &&
      (project.stage === "idea" ||
        (project.stage === "questions" && !hasQuestions));
    const ideaAttachmentsPayload = needsInlineIdeaAttachments
      ? buildMcpProjectAttachmentPayload(
          await listProjectAttachmentsForProject(ctx.auth.userId, project.id),
          { source: "idea" },
        )
      : null;

    return formatMcpSuccess({
      summary: syncState.needsSync
        ? `Status project "${project.title}": tahap ${project.stage} (ada pembaruan perlu disinkronkan ke PRD/Task).`
        : `Status project "${project.title}": tahap ${project.stage}.`,
      data: {
        title: project.title,
        idea: project.idea,
        stage: project.stage,
        language: project.language,
        platforms: project.platforms ?? [],
        storage_mode: project.storageMode ?? null,
        template: project.templateSlug,
        template_detail: templateDetail,
        ...(authPolicy.requiresAuth
          ? { auth_policy: toMcpAuthPolicySummary(authPolicy) }
          : {}),
        project_attachments: attachmentMeta.map((a) => ({
          id: a.id,
          filename: a.filename,
          kind: a.kind,
          mime_type: a.mimeType,
          size_bytes: a.sizeBytes,
        })),
        ...(ideaAttachmentsPayload
          ? { idea_attachments: ideaAttachmentsPayload.items }
          : {}),
        counts,
        answers_submitted: answersSubmitted,
        structure_approved: structureApproved,
        prd_approved: prdApproved,
        execution_approved: executionApproved,
        prd_sections_done: prdDone,
        prd_sections_missing: prdMissing,
        design: designInfo,
        tasks_waiting_design: tasksWaitingDesign,
        tasks_design_changed: tasksDesignChanged,
        unlinked_design_pages: unlinkedDesignPages,
        uncovered_features: syncState.uncoveredFeatures,
        sync_required: {
          needs_sync: syncState.needsSync,
          answers_updated: syncState.answersUpdated,
          structure_updated: syncState.structureUpdated,
          structure_needs_update: syncState.structureNeedsUpdate,
          prd_needs_update: syncState.prdNeedsUpdate,
          tasks_needs_update: syncState.tasksNeedsUpdate,
        },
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
        syncState,
        hasStartedTasks,
        hasTasks: totalTasks > 0,
        design: designInfo,
        tasksWaitingDesign,
        tasksDesignChanged,
        unlinkedDesignPages,
        hasAttachments: attachmentMeta.length > 0,
        authEnforced: authPolicy.enforced,
        answerUrl: `${ctx.appBaseUrl}/app/p/${project.id}/questions`,
        mapUrl: `${ctx.appBaseUrl}/app/p/${project.id}/map`,
        prdUrl: `${ctx.appBaseUrl}/app/p/${project.id}/prd`,
        tasksUrl: `${ctx.appBaseUrl}/app/p/${project.id}/tasks`,
        designUrl: `${ctx.appBaseUrl}/designkit/p/${project.id}`,
      }),
      extraContent:
        ideaAttachmentsPayload && ideaAttachmentsPayload.imageBlocks.length > 0
          ? ideaAttachmentsPayload.imageBlocks
          : undefined,
    });
  },
};
