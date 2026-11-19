import { assertAllowedDesignStage } from "@/core/design-state";
import { claimNextDesignWorkTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { projectIdInputSchema } from "@/lib/schemas/project";
import {
  getDraftWorkNextSteps,
  getReviseWorkNextSteps,
} from "@/mcp/designkit/instructions";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const getNextDesignWorkTool: McpToolDefinition<
  typeof projectIdInputSchema
> = {
  name: "get_next_design_work",
  description:
    "Mengambil secara atomik 1 pekerjaan desain berikutnya: revisi halaman dengan komentar terbuka (prioritas utama) atau draft halaman planned berikutnya.",
  inputSchema: projectIdInputSchema,
  fixHint: "Berikan project_id UUID yang berstatus building di DesignKit.",
  example: { project_id: "<uuid>" },
  async execute(input, ctx) {
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
    );
    if (!summary) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    const stageCheck = assertAllowedDesignStage(
      summary.design?.status ?? "not_started",
      "get_next_design_work",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const claimed = await claimNextDesignWorkTx(
      ctx.auth.userId,
      summary.project.id,
    );
    if (!claimed.ok) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: `Project "${input.project_id}" tidak ditemukan.`,
        fix: "Periksa project_id melalui MCP VibeKit.",
      });
    }

    if (!claimed.work) {
      const designUrl = `${ctx.appBaseUrl}/designkit/p/${summary.project.id}`;
      return formatMcpSuccess({
        summary: `Tidak ada pekerjaan desain tertunda saat ini (${claimed.reason}).`,
        data: { work: null, reason: claimed.reason, design_url: designUrl },
        nextSteps:
          claimed.reason === "design_done"
            ? [
                `Semua halaman sudah disetujui! Minta user menekan "Selesaikan desain" di ${designUrl}.`,
              ]
            : [
                `Menunggu user meninjau, memberi komentar, atau menyetujui halaman di ${designUrl}. Jangan mengarang pekerjaan.`,
              ],
      });
    }

    const { type, page, comments } = claimed.work;
    if (type === "revise") {
      return formatMcpSuccess({
        summary: `Klaim revisi halaman "${page.key}" (${comments.length} komentar terbuka).`,
        data: {
          work: {
            type: "revise",
            page: {
              key: page.key,
              title: page.title,
              purpose: page.purpose,
              route: page.route,
              feature_keys: page.featureKeys,
              sections: page.sections,
              states: page.states,
              notes: page.notes,
              version: page.version,
              html: page.html ?? "",
            },
            comments: comments.map((c) => ({
              id: c.id,
              element: { vk_id: c.vkId, tag: c.tag, text: c.textSnippet },
              text: c.text,
              from_version: c.fromVersion,
            })),
          },
        },
        nextSteps: getReviseWorkNextSteps(summary.project.language),
      });
    }

    return formatMcpSuccess({
      summary: `Klaim draft halaman "${page.key}" ("${page.title}").`,
      data: {
        work: {
          type: "draft",
          page: {
            key: page.key,
            title: page.title,
            purpose: page.purpose,
            route: page.route,
            feature_keys: page.featureKeys,
            sections: page.sections,
            states: page.states,
            notes: page.notes,
          },
        },
      },
      nextSteps: getDraftWorkNextSteps(summary.project.language),
    });
  },
};

