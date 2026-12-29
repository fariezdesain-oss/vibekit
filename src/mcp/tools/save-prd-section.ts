import { inspectPrdAuthCompliance } from "@/core/auth-policy";
import { inspectPrdBoundaries } from "@/core/prd-boundaries";
import { assertAllowedStageForTool, stageAtLeast } from "@/core/state-machine";
import { resolveProjectAuthPolicyFromProject } from "@/db/repositories/auth-policy-repo";
import { upsertPrdSectionTx } from "@/db/repositories/prd-repo";
import { listProjectAttachmentMetaForProject } from "@/db/repositories/project-attachments-repo";
import { getProjectForUser } from "@/db/repositories/projects-repo";
import { savePrdSectionSchema } from "@/lib/schemas/prd";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import { getPrdSectionNextSteps } from "@/mcp/instructions";
import type { McpToolDefinition } from "@/mcp/types";

export const savePrdSectionTool: McpToolDefinition<
  typeof savePrdSectionSchema
> = {
  name: "save_prd_section",
  description:
    "Menyimpan atau memperbarui salah satu dari 7 bagian PRD (overview, requirements, core_features, user_flow, architecture, database_schema, tech_stack) dalam format Markdown.",
  inputSchema: savePrdSectionSchema,
  fixHint:
    "Berikan project_id UUID, nama section yang valid, dan content_markdown (50..60000 karakter).",
  example: {
    project_id: "<uuid>",
    section: "overview",
    content_markdown:
      "Aplikasi kasir sederhana untuk membantu pemilik warung mencatat transaksi harian secara cepat dan akurat.",
  },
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
      "save_prd_section",
      {
        structureApproved:
          Boolean(project.structureApprovedAt) ||
          stageAtLeast(project.stage, "prd"),
      },
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const saved = await upsertPrdSectionTx({
      userId: ctx.auth.userId,
      projectId: project.id,
      section: input.section,
      content: input.content_markdown,
      updatedBy: "agent",
    });

    if (!saved.ok) {
      if (saved.code === "FORBIDDEN_STAGE") {
        return formatMcpError({
          code: "FORBIDDEN_STAGE",
          problem:
            saved.message ??
            `Bagian PRD "${input.section}" belum dapat disimpan pada tahap proyek saat ini.`,
          fix: "Pastikan struktur fitur sudah disetujui sebelum menyimpan PRD.",
        });
      }
      if (saved.code === "CONFLICT") {
        return formatMcpError({
          code: "CONFLICT",
          problem: `Bagian PRD "${input.section}" gagal disimpan karena konflik pembaruan.`,
          fix: "Coba ulangi save_prd_section untuk menyimpan bagian ini.",
        });
      }
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui list_projects.",
      });
    }

    const prdUrl = `${ctx.appBaseUrl}/app/p/${project.id}/prd`;
    const designUrl = `${ctx.appBaseUrl}/designkit/p/${project.id}`;
    const boundaryCheck = inspectPrdBoundaries(
      input.section,
      input.content_markdown,
      project.language,
    );
    const shouldCheckAuth =
      input.section === "tech_stack" ||
      input.section === "database_schema" ||
      input.section === "architecture" ||
      saved.missing.length > 0;
    const authPolicy = shouldCheckAuth
      ? await resolveProjectAuthPolicyFromProject(project)
      : null;
    const authCheck = authPolicy
      ? inspectPrdAuthCompliance(
          input.section,
          input.content_markdown,
          authPolicy,
          project.language,
        )
      : { checked: false, compliant: true, warnings: [] };
    const attachmentMeta =
      saved.missing.length > 0
        ? await listProjectAttachmentMetaForProject(ctx.auth.userId, project.id)
        : [];
    const baseNextSteps = getPrdSectionNextSteps(
      project.language,
      saved.missing,
      prdUrl,
      designUrl,
      {
        prdApproved:
          Boolean(project.prdApprovedAt) ||
          stageAtLeast(project.stage, "tasks"),
        hasAttachments: attachmentMeta.length > 0,
        authEnforced: Boolean(authPolicy?.enforced),
      },
    );
    const warningSteps = [
      ...boundaryCheck.warnings.map((w) => `Peringatan batas lingkup: ${w}`),
      ...authCheck.warnings.map((w) => `Peringatan kebijakan Auth: ${w}`),
    ];
    return formatMcpSuccess({
      summary: `Bagian PRD "${saved.section}" (v${saved.version}) tersimpan untuk "${project.title}".`,
      data: {
        section: saved.section,
        version: saved.version,
        done: saved.done,
        missing: saved.missing,
        prd_url: prdUrl,
        ...(boundaryCheck.warnings.length > 0
          ? { boundary_warnings: boundaryCheck.warnings }
          : {}),
        ...(authCheck.warnings.length > 0
          ? { auth_warnings: authCheck.warnings }
          : {}),
      },
      nextSteps:
        warningSteps.length > 0
          ? [...warningSteps, ...baseNextSteps]
          : baseNextSteps,
    });
  },
};

