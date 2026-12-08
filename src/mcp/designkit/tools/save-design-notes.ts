import { assertAllowedDesignStage } from "@/core/design-state";
import { saveDesignNotesTx } from "@/db/repositories/design-pages-repo";
import { getDesignProjectSummaryForUser } from "@/db/repositories/design-projects-repo";
import { saveDesignNotesSchema } from "@/lib/schemas/design";
import { formatMcpError, formatMcpSuccess } from "@/mcp/format";
import type { McpToolDefinition } from "@/mcp/types";

export const saveDesignNotesTool: McpToolDefinition<
  typeof saveDesignNotesSchema
> = {
  name: "save_design_notes",
  description:
    "Menyimpan bagian Catatan Agent pada DESIGN.md (komponen berulang, penamaan, keputusan layout). Idempoten.",
  inputSchema: saveDesignNotesSchema,
  fixHint: "Berikan project_id UUID dan notes_markdown (20..20000 karakter).",
  example: {
    project_id: "<uuid>",
    notes_markdown: "## Komponen Berulang\n- Kartu ringkasan memakai padding var(--vk-space-4).",
  },
  async execute(input, ctx) {
    const summary = await getDesignProjectSummaryForUser(
      ctx.auth.userId,
      input.project_id,
      { includeHtml: false },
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
      "save_design_notes",
    );
    if (!stageCheck.allowed) {
      return formatMcpError({
        code: stageCheck.code,
        problem: stageCheck.problem,
        fix: stageCheck.fix,
      });
    }

    const saved = await saveDesignNotesTx({
      userId: ctx.auth.userId,
      projectId: summary.project.id,
      notesMarkdown: input.notes_markdown,
    });
    if (!saved) {
      return formatMcpError({
        code: "NOT_FOUND",
        problem: "Desain tidak ditemukan.",
        fix: "Mulai desain di halaman DesignKit terlebih dahulu.",
      });
    }

    return formatMcpSuccess({
      summary: "Catatan agent pada DESIGN.md berhasil diperbarui.",
      data: { project_id: summary.project.id, updated: true },
      nextSteps: ["Lanjutkan pekerjaan desain lewat get_next_design_work atau cek get_design_status."],
    });
  },
};

