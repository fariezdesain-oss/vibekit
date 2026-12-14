import { detectProjectAuthPolicy } from "@/core/auth-policy";
import { buildMcpProjectAttachmentPayload } from "@/core/project-attachments";
import { findSelectedOptionDetails } from "@/core/question-options";
import { assertAllowedStageForTool } from "@/core/state-machine";
import {
  serializeAnswerValueToText,
  toMcpAuthPolicySummary,
} from "@/db/repositories/auth-policy-repo";
import { listProjectAttachmentsForProject } from "@/db/repositories/project-attachments-repo";
import { listQuestionsWithAnswers } from "@/db/repositories/questions-repo";
import { resolveTemplateDetail } from "@/db/repositories/templates-repo";
import { projectIdInputSchema } from "@/lib/schemas/project";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getAnswersNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const getAnswersTool: McpToolDefinition<typeof projectIdInputSchema> = {
  name: "get_answers",
  description:
    "Mengambil status dan isi jawaban klarifikasi pengguna. Mengembalikan status 'pending' jika user belum menekan 'Bikin Struktur'.",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id berupa UUID yang valid.",
  example: { project_id: "11111111-1111-4111-8111-111111111111" },
  async execute(input, ctx) {
    const result = await listQuestionsWithAnswers(
      ctx.auth.userId,
      input.project_id,
    );
    if (!result) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    const stageCheck = assertAllowedStageForTool(
      result.project.stage,
      "get_answers",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const isAnswered = result.project.answersSubmittedAt !== null;
    const status = isAnswered ? "answered" : "pending";
    const answerUrl = `${ctx.appBaseUrl}/app/p/${result.project.id}/questions`;
    const [templateDetail, attachments] = await Promise.all([
      resolveTemplateDetail(result.project.templateSlug),
      listProjectAttachmentsForProject(ctx.auth.userId, result.project.id),
    ]);
    const attachmentPayload = buildMcpProjectAttachmentPayload(attachments, {
      source: "idea",
    });
    const authPolicy = detectProjectAuthPolicy({
      idea: result.project.idea,
      answers: result.items.map((item) =>
        serializeAnswerValueToText(item.answerValue),
      ),
      templateSlug: result.project.templateSlug ?? null,
      platforms: result.project.platforms ?? [],
      storageMode: result.project.storageMode ?? null,
    });

    return formatMcpSuccess({
      summary: isAnswered
        ? `Jawaban klarifikasi untuk "${result.project.title}" sudah tersedia.`
        : `Pengguna belum menyelesaikan jawaban di web untuk "${result.project.title}".`,
      data: {
        status,
        idea: result.project.idea,
        platforms: result.project.platforms ?? [],
        storage_mode: result.project.storageMode ?? null,
        template: result.project.templateSlug ?? null,
        template_detail: templateDetail,
        ...(authPolicy.requiresAuth
          ? { auth_policy: toMcpAuthPolicySummary(authPolicy) }
          : {}),
        ...(attachmentPayload.items.length > 0
          ? { idea_attachments: attachmentPayload.items }
          : {}),
        answers: result.items.map((item) => {
          const selectedDetails = findSelectedOptionDetails(
            item.options,
            item.answerValue,
          );
          return {
            key: item.key,
            text: item.text,
            type: item.type,
            answer: item.answerValue ?? null,
            ...(selectedDetails.length > 0
              ? { selected_option_details: selectedDetails }
              : {}),
            skipped: item.skipped ?? false,
          };
        }),
      },
      nextSteps: getAnswersNextSteps({
        language: result.project.language,
        status,
        answerUrl,
        hasAttachments: attachmentPayload.items.length > 0,
        authEnforced: authPolicy.enforced,
      }),
      extraContent:
        attachmentPayload.imageBlocks.length > 0
          ? attachmentPayload.imageBlocks
          : undefined,
    });
  },
};
